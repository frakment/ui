#!/usr/bin/env node
import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import ts from "typescript";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "../../../apps");
const manifestPath = path.join(rootDir, "frakment.json");
const outputDir = path.join(rootDir, "public/r");

const skipPackages = new Set(["react", "react-dom", "next"]);
const componentNamePattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;

const isWithin = (root, target) => {
  const relative = path.relative(root, target);
  return (
    relative === "" ||
    (relative !== ".." &&
      !relative.startsWith(`..${path.sep}`) &&
      !path.isAbsolute(relative))
  );
};

function assertRelativePath(value, label) {
  if (
    typeof value !== "string" ||
    value.length === 0 ||
    value.includes("\0") ||
    path.isAbsolute(value) ||
    path.win32.isAbsolute(value) ||
    /^[a-zA-Z]:/u.test(value) ||
    value.split(/[\\/]/u).some((segment) => segment === ".." || segment === ".")
  ) {
    throw new Error(`${label} must be a safe relative path`);
  }
}

function assertComponentName(value, label) {
  if (typeof value !== "string" || !componentNamePattern.test(value)) {
    throw new Error(`${label} must be a valid component slug`);
  }
}

export function assertUniqueComponentNames(components) {
  const indexes = new Map();
  for (const [index, component] of components.entries()) {
    assertComponentName(component.name, `Component at manifest index ${index}`);
    const previousIndex = indexes.get(component.name);
    if (previousIndex !== undefined) {
      throw new Error(
        `Duplicate component name "${component.name}" at manifest index ${index} (first declared at index ${previousIndex})`
      );
    }
    indexes.set(component.name, index);
  }
}

async function resolveSourcePath(relativePath, label) {
  assertRelativePath(relativePath, label);
  const root = await fs.realpath(rootDir);
  const target = path.resolve(root, relativePath);
  if (!isWithin(root, target)) {
    throw new Error(`${label} escapes the web project root`);
  }

  const realTarget = await fs.realpath(target);
  if (!isWithin(root, realTarget)) {
    throw new Error(`${label} resolves outside the web project root`);
  }
  return realTarget;
}

async function ensureOutputDirectory(directory) {
  const root = await fs.realpath(rootDir);
  const parent = await fs.realpath(path.dirname(directory));
  if (!isWithin(root, parent)) {
    throw new Error(`Output directory escapes the web project root: ${directory}`);
  }
  const target = path.join(parent, path.basename(directory));
  await fs.mkdir(target, { recursive: true });
  const realDirectory = await fs.realpath(directory);
  if (realDirectory === root || !isWithin(root, realDirectory)) {
    throw new Error(`Output directory escapes the web project root: ${directory}`);
  }
  return realDirectory;
}

async function writeOutputFile(directory, name, content) {
  const target = path.join(directory, name);
  const temporary = path.join(directory, `.frakment-${randomUUID()}.tmp`);
  await fs.writeFile(temporary, content, { flag: "wx" });
  try {
    await fs.rename(temporary, target);
  } finally {
    await fs.rm(temporary, { force: true });
  }
}

function normalizePackage(spec) {
  if (spec.startsWith("@")) {
    return spec.split("/").slice(0, 2).join("/");
  }
  return spec.split("/")[0];
}

function packageName(spec) {
  if (spec.startsWith("@")) {
    const versionSeparator = spec.indexOf("@", 1);
    return versionSeparator > 0 ? spec.slice(0, versionSeparator) : spec;
  }
  return spec.split("@")[0];
}

function canonicalize(value) {
  if (Array.isArray(value)) {
    return `[${value.map(canonicalize).join(",")}]`;
  }
  if (value && typeof value === "object") {
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonicalize(value[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

function createIntegrity(payload) {
  return `sha256:${createHash("sha256")
    .update(canonicalize(payload), "utf8")
    .digest("hex")}`;
}

export function detectImports(src) {
  const external = new Set();
  const registry = new Set();

  const addSpecifier = (specifier) => {
    if (specifier.startsWith("@/components/ui/")) {
      const name = specifier.slice("@/components/ui/".length).split("/")[0];
      if (name) {
        registry.add(name);
      }
      return;
    }
    if (
      specifier.startsWith("@/") ||
      specifier.startsWith(".") ||
      specifier.startsWith("node:") ||
      specifier.startsWith("next/")
    ) {
      return;
    }
    const root = normalizePackage(specifier);
    if (!skipPackages.has(root)) {
      external.add(root);
    }
  };

  const sourceFile = ts.createSourceFile(
    "registry-component.tsx",
    src,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX
  );
  const visit = (node) => {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier &&
      ts.isStringLiteralLike(node.moduleSpecifier)
    ) {
      addSpecifier(node.moduleSpecifier.text);
    } else if (ts.isCallExpression(node)) {
      const isDynamicImport = node.expression.kind === ts.SyntaxKind.ImportKeyword;
      const isRequire =
        ts.isIdentifier(node.expression) && node.expression.text === "require";
      const argument = node.arguments[0];
      if (
        (isDynamicImport || isRequire) &&
        argument &&
        ts.isStringLiteralLike(argument)
      ) {
        addSpecifier(argument.text);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);

  return { external: [...external].sort(), registry: [...registry].sort() };
}

async function walkFiles(dir, baseDir = dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walkFiles(fullPath, baseDir)));
    } else if (entry.isFile()) {
      files.push({
        fullPath,
        relativePath: path.relative(baseDir, fullPath).replace(/\\/gu, "/"),
      });
    }
  }
  return files;
}

async function main() {
  console.log("🔨 Building Frakment registry...");

  const manifest = JSON.parse(await fs.readFile(manifestPath, "utf8"));
  if (!Array.isArray(manifest.components)) {
    throw new Error("Manifest components must be an array");
  }
  assertUniqueComponentNames(manifest.components);
  const safeOutputDir = await ensureOutputDirectory(outputDir);

  for (const component of manifest.components) {
    const files = [];
    const autoExternal = new Set();
    const autoRegistry = new Set();

    if (component.sourceDir) {
      const srcDir = await resolveSourcePath(
        component.sourceDir,
        `Component "${component.name}" sourceDir`
      );
      const dirFiles = await walkFiles(srcDir);
      const targetBase = component.targetDir ?? component.sourceDir;
      assertRelativePath(
        targetBase,
        `Component "${component.name}" targetDir`
      );

      for (const f of dirFiles) {
        const content = (await fs.readFile(f.fullPath, "utf8")).replace(
          /\r\n/gu,
          "\n"
        );
        files.push({
          content,
          path: `${targetBase}/${f.relativePath}`
            .replace(/\\/gu, "/")
            .replace(/\/+/gu, "/"),
        });
        if (f.fullPath.endsWith(".ts") || f.fullPath.endsWith(".tsx")) {
          const detected = detectImports(content);
          detected.external.forEach((x) => autoExternal.add(x));
          detected.registry.forEach((x) => autoRegistry.add(x));
        }
      }
    } else if (component.source) {
      const srcPath = await resolveSourcePath(
        component.source,
        `Component "${component.name}" source`
      );
      const content = (await fs.readFile(srcPath, "utf8")).replace(
        /\r\n/gu,
        "\n"
      );
      assertRelativePath(
        component.target,
        `Component "${component.name}" target`
      );
      files.push({
        content,
        path: component.target.replace(/\\/gu, "/"),
      });
      const detected = detectImports(content);
      detected.external.forEach((x) => autoExternal.add(x));
      detected.registry.forEach((x) => autoRegistry.add(x));
    } else {
      throw new Error(
        `Component "${component.name}" has no source or sourceDir`
      );
    }

    if (component.additionalFiles && Array.isArray(component.additionalFiles)) {
      for (const additional of component.additionalFiles) {
        const srcPath = await resolveSourcePath(
          additional.source,
          `Component "${component.name}" additional source`
        );
        const content = (await fs.readFile(srcPath, "utf8")).replace(
          /\r\n/gu,
          "\n"
        );
        assertRelativePath(
          additional.target,
          `Component "${component.name}" additional target`
        );
        files.push({
          content,
          path: additional.target.replace(/\\/gu, "/"),
        });
        const detected = detectImports(content);
        detected.external.forEach((x) => autoExternal.add(x));
        detected.registry.forEach((x) => autoRegistry.add(x));
      }
    }

    autoRegistry.delete(component.name);

    const manualDependencies = component.dependencies ?? [];
    const manualPackageNames = new Set(manualDependencies.map(packageName));
    const dependencies = [
      ...new Set([
        ...[...autoExternal].filter(
          (dependency) => !manualPackageNames.has(packageName(dependency))
        ),
        ...manualDependencies,
      ]),
    ].sort();
    const registryDependencies = [
      ...new Set([...autoRegistry, ...(component.registryDependencies ?? [])]),
    ].sort();

    if (component.assets && Array.isArray(component.assets)) {
      for (const asset of component.assets) {
        const assetPath = await resolveSourcePath(
          asset.path,
          `Component "${component.name}" asset`
        );
        const assetBuf = await fs.readFile(assetPath);
        assertRelativePath(
          asset.target,
          `Component "${component.name}" asset target`
        );
        files.push({
          content: assetBuf.toString("base64"),
          encoding: "base64",
          path: asset.target.replace(/\\/gu, "/"),
          target: asset.target.replace(/\\/gu, "/"),
          type: "registry:file",
        });
      }
    }

    const payload = {
      dependencies,
      deprecated: component.deprecated ?? false,
      description: component.description,
      files,
      name: component.name,
      registryDependencies,
      title: component.title,
      version: component.version ?? "0.0.0",
    };
    payload.integrity = createIntegrity(payload);

    await writeOutputFile(
      safeOutputDir,
      `${component.name}.json`,
      JSON.stringify(payload, null, 2)
    );

    const depsStr = dependencies.length ? dependencies.join(", ") : "-";
    const regStr = registryDependencies.length
      ? registryDependencies.join(", ")
      : "-";
    console.log(
      `  ✓ ${component.name} → public/r/${component.name}.json (${files.length} file${files.length > 1 ? "s" : ""})`
    );
    console.log(`      deps: [${depsStr}]  regdeps: [${regStr}]`);
  }

  const index = {
    components: manifest.components.map((c) => ({
      deprecated: c.deprecated ?? false,
      description: c.description,
      name: c.name,
      title: c.title,
      version: c.version ?? "0.0.0",
    })),
    homepage: manifest.homepage,
    name: manifest.name,
  };
  await writeOutputFile(
    safeOutputDir,
    "index.json",
    JSON.stringify(index, null, 2)
  );
  console.log("  ✓ index.json");
  console.log(`\n✅ Built ${manifest.components.length} component(s).`);

  const componentNames = new Set(
    manifest.components.map((component) => `${component.name}.json`)
  );
  for (const entry of await fs.readdir(safeOutputDir, { withFileTypes: true })) {
    if (
      entry.isFile() &&
      entry.name.endsWith(".json") &&
      entry.name !== "index.json" &&
      !componentNames.has(entry.name)
    ) {
      await fs.unlink(path.join(safeOutputDir, entry.name));
    }
  }

  const registryFiles = ["index.json", ...componentNames].sort();
  const registryDigests = Object.fromEntries(
    await Promise.all(
      registryFiles.map(async (name) => {
        const content = await fs.readFile(path.join(safeOutputDir, name));
        return [
          name,
          `sha256:${createHash("sha256").update(content).digest("hex")}`,
        ];
      })
    )
  );
  await writeOutputFile(
    safeOutputDir,
    "manifest.json",
    JSON.stringify({ files: registryDigests, version: 1 }, null, 2)
  );
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main().catch((err) => {
    console.error("❌ Build failed:", err);
    process.exit(1);
  });
}
