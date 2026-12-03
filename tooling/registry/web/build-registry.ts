#!/usr/bin/env node
import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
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

function detectImports(src) {
  const external = new Set();
  const registry = new Set();

  const patterns = [
    /from\s+["']([^"']+)["']/gu,
    /import\s*\(\s*["']([^"']+)["']\s*\)/gu,
  ];

  for (const re of patterns) {
    let m;
    while ((m = re.exec(src))) {
      const spec = m[1];

      if (spec.startsWith("@/components/ui/")) {
        const name = spec.slice("@/components/ui/".length).split("/")[0];
        if (name) {
          registry.add(name);
        }
        continue;
      }
      if (spec.startsWith("@/")) {
        continue;
      }
      if (spec.startsWith(".")) {
        continue;
      }
      if (spec.startsWith("node:")) {
        continue;
      }
      if (spec.startsWith("next/")) {
        continue;
      }

      const root = normalizePackage(spec);
      if (skipPackages.has(root)) {
        continue;
      }
      external.add(root);
    }
  }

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
  const safeOutputDir = await ensureOutputDirectory(outputDir);

  for (const component of manifest.components) {
    assertComponentName(component.name, "Component name");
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

  const skills = manifest.skills ?? [];
  if (!Array.isArray(skills)) {
    throw new Error("Manifest skills must be an array");
  }
  const skillsOutDir = await ensureOutputDirectory(
    path.join(rootDir, "public/skills")
  );
  const skillIndex = [];
  for (const skill of skills) {
    assertComponentName(skill.name, "Skill name");
    const srcPath = await resolveSourcePath(
      skill.source,
      `Skill "${skill.name}" source`
    );
    const content = (await fs.readFile(srcPath, "utf8")).replace(
      /\r\n/gu,
      "\n"
    );
    const skillDir = path.join(skillsOutDir, skill.name);
    try {
      if ((await fs.lstat(skillDir)).isSymbolicLink()) {
        throw new Error(`Skill output path must not be a symlink: ${skill.name}`);
      }
    } catch (error) {
      if (
        !(error instanceof Error) ||
        !("code" in error) ||
        error.code !== "ENOENT"
      ) {
        throw error;
      }
    }
    await fs.mkdir(skillDir, { recursive: true });
    const realSkillDir = await fs.realpath(skillDir);
    if (!isWithin(skillsOutDir, realSkillDir)) {
      throw new Error(`Skill output path escapes public/skills: ${skill.name}`);
    }
    await writeOutputFile(realSkillDir, "SKILL.md", content);
    const hex = createHash("sha256").update(content, "utf8").digest("hex");
    skillIndex.push({
      description: skill.description,
      digest: `sha256:${hex}`,
      name: skill.name,
      title: skill.title,
      url: `/skills/${skill.name}/SKILL.md`,
      version: skill.version ?? "0.0.0",
    });
    console.log(
      `  ✓ skill ${skill.name} → public/skills/${skill.name}/SKILL.md`
    );
  }
  if (skills.length > 0) {
    await writeOutputFile(
      skillsOutDir,
      "index.json",
      JSON.stringify({ skills: skillIndex }, null, 2)
    );
    console.log("  ✓ public/skills/index.json");
  }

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

  const skillNames = new Set(skills.map((skill) => skill.name));
  for (const entry of await fs.readdir(skillsOutDir, { withFileTypes: true })) {
    if (entry.isDirectory() && !skillNames.has(entry.name)) {
      await fs.rm(path.join(skillsOutDir, entry.name), {
        force: true,
        recursive: true,
      });
    } else if (
      entry.isFile() &&
      entry.name === "index.json" &&
      skills.length === 0
    ) {
      await fs.unlink(path.join(skillsOutDir, entry.name));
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

main().catch((err) => {
  console.error("❌ Build failed:", err);
  process.exit(1);
});
