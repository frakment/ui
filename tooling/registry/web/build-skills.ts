#!/usr/bin/env node
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(scriptDir, "../../../apps");
const sourceRoot = path.join(appRoot, "node_modules/@frakment/skills/skills");
const publicRoot = path.join(appRoot, "public");
const outputRoot = path.join(publicRoot, "skills");
const skillNamePattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;
const allowedTrustTiers = new Set(["Verified", "Community", "Experimental"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function digest(content: Buffer): string {
  return `sha256:${createHash("sha256").update(content).digest("hex")}`;
}

function getMimeType(filePath: string): string {
  const extension = path.extname(filePath).toLowerCase();
  const mimeTypes: Record<string, string> = {
    ".css": "text/css",
    ".html": "text/html",
    ".js": "text/javascript",
    ".json": "application/json",
    ".md": "text/markdown",
    ".py": "text/x-python",
    ".sh": "text/x-shellscript",
    ".ts": "text/typescript",
    ".tsx": "text/typescript",
    ".txt": "text/plain",
    ".yaml": "application/yaml",
    ".yml": "application/yaml",
  };
  return mimeTypes[extension] ?? "application/octet-stream";
}

function parseSkillFrontmatter(source: string, filePath: string) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u.exec(source);
  if (!match) {
    throw new Error(`${filePath}: expected YAML frontmatter at the start`);
  }
  const frontmatter: unknown = parse(match[1]);
  if (
    !isRecord(frontmatter) ||
    typeof frontmatter.name !== "string" ||
    typeof frontmatter.description !== "string" ||
    !frontmatter.name.trim() ||
    !frontmatter.description.trim()
  ) {
    throw new Error(`${filePath}: frontmatter needs name and description`);
  }
  if (!skillNamePattern.test(frontmatter.name)) {
    throw new Error(`${filePath}: invalid skill name "${frontmatter.name}"`);
  }
  if (
    frontmatter.metadata !== undefined &&
    !isRecord(frontmatter.metadata)
  ) {
    throw new Error(`${filePath}: frontmatter metadata must be an object`);
  }

  const declaredTier = isRecord(frontmatter.metadata)
    ? frontmatter.metadata["dev.frakment/trustTier"]
    : undefined;
  const trustTier = declaredTier ?? "Verified";
  if (typeof trustTier !== "string" || !allowedTrustTiers.has(trustTier)) {
    throw new Error(`${filePath}: invalid Frakment trust tier`);
  }

  return { frontmatter, trustTier };
}

async function walkFiles(directory: string, baseDirectory: string) {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  const files: { absolutePath: string; relativePath: string }[] = [];

  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const absolutePath = path.join(directory, entry.name);
    if (entry.isSymbolicLink()) {
      throw new Error(`Skill files cannot be symlinks: ${absolutePath}`);
    }
    if (entry.isDirectory()) {
      files.push(...(await walkFiles(absolutePath, baseDirectory)));
      continue;
    }
    if (!entry.isFile()) {
      throw new Error(`Unsupported skill entry: ${absolutePath}`);
    }
    files.push({
      absolutePath,
      relativePath: path
        .relative(baseDirectory, absolutePath)
        .split(path.sep)
        .join("/"),
    });
  }

  return files;
}

export async function removeStaleSkillFiles(
  outputDirectory: string,
  expectedPaths: ReadonlySet<string>
) {
  const outputFiles = await walkFiles(outputDirectory, outputDirectory);
  for (const file of outputFiles) {
    if (!expectedPaths.has(file.relativePath)) {
      await fs.unlink(file.absolutePath);
    }
  }
}

async function main() {
  await fs.mkdir(outputRoot, { recursive: true });
  const entries = await fs.readdir(sourceRoot, { withFileTypes: true });
  const skillDirectories = entries
    .filter((entry) => entry.isDirectory())
    .sort((a, b) => a.name.localeCompare(b.name));

  if (skillDirectories.length === 0) {
    throw new Error(`No skills found in ${sourceRoot}`);
  }

  const manifestSkills = [];
  const indexSkills = [];
  const knownSkills = new Set<string>();
  const expectedResourcePaths = new Map<string, Set<string>>();

  for (const directory of skillDirectories) {
    if (!skillNamePattern.test(directory.name)) {
      throw new Error(`Invalid skill directory name "${directory.name}"`);
    }

    const sourceDirectory = path.join(sourceRoot, directory.name);
    const files = await walkFiles(sourceDirectory, sourceDirectory);
    const expectedPaths = new Set(files.map((file) => file.relativePath));
    expectedResourcePaths.set(directory.name, expectedPaths);
    const skillMarkdown = files.find((file) => file.relativePath === "SKILL.md");
    if (!skillMarkdown) {
      throw new Error(`${sourceDirectory} must contain a root SKILL.md`);
    }

    const skillContent = await fs.readFile(skillMarkdown.absolutePath);
    const parsed = parseSkillFrontmatter(
      skillContent.toString("utf8"),
      skillMarkdown.absolutePath
    );
    if (parsed.frontmatter.name !== directory.name) {
      throw new Error(
        `${skillMarkdown.absolutePath}: name must match directory "${directory.name}"`
      );
    }

    const resources = [];
    let totalSize = 0;
    for (const file of files) {
      const content = await fs.readFile(file.absolutePath);
      totalSize += content.byteLength;
      const uri = `skill://frakment/${directory.name}/${file.relativePath}`;
      const publicPath = `skills/${directory.name}/${file.relativePath}`;
      const outputPath = path.resolve(publicRoot, publicPath);
      if (!outputPath.startsWith(`${path.resolve(publicRoot)}${path.sep}`)) {
        throw new Error(`Skill resource escapes public directory: ${publicPath}`);
      }

      await fs.mkdir(path.dirname(outputPath), { recursive: true });
      await fs.copyFile(file.absolutePath, outputPath);
      resources.push({
        digest: digest(content),
        mimeType: getMimeType(file.relativePath),
        path: publicPath,
        size: content.byteLength,
        uri,
      });
    }

    if (resources.length > 512 || totalSize > 16_777_216) {
      throw new Error(
        `${directory.name} exceeds SEP-2640 skill resource limits`
      );
    }

    const skillUri = `skill://frakment/${directory.name}/SKILL.md`;
    const skillResource = resources.find((resource) => resource.uri === skillUri);
    if (!skillResource) {
      throw new Error(`${directory.name} is missing its SKILL.md resource`);
    }

    knownSkills.add(directory.name);
    manifestSkills.push({
      frontmatter: parsed.frontmatter,
      resources,
      trustTier: parsed.trustTier,
      uri: skillUri,
    });
    indexSkills.push({
      description: parsed.frontmatter.description,
      digest: skillResource.digest,
      name: directory.name,
      size: skillResource.size,
      title: directory.name
        .split("-")
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(" "),
      url: `/skills/${directory.name}/SKILL.md`,
      version:
        typeof parsed.frontmatter.version === "string"
          ? parsed.frontmatter.version
          : undefined,
    });
  }

  const publicEntries = await fs.readdir(outputRoot, { withFileTypes: true });
  const staleDirectories = publicEntries
    .filter(
      (entry) =>
        entry.isDirectory() &&
        !knownSkills.has(entry.name) &&
        skillNamePattern.test(entry.name)
    )
    .map((entry) => entry.name);
  if (staleDirectories.length > 0) {
    throw new Error(
      `Remove stale published skills before building: ${staleDirectories.join(", ")}`
    );
  }

  for (const skillName of knownSkills) {
    await removeStaleSkillFiles(
      path.join(outputRoot, skillName),
      expectedResourcePaths.get(skillName) ?? new Set<string>()
    );
  }

  await fs.writeFile(
    path.join(outputRoot, "index.json"),
    `${JSON.stringify({ skills: indexSkills }, null, 2)}\n`,
    "utf8"
  );
  await fs.writeFile(
    path.join(outputRoot, "manifest.json"),
    `${JSON.stringify({ skills: manifestSkills, version: 1 }, null, 2)}\n`,
    "utf8"
  );
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main().catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  });
}
