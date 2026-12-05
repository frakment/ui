import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { removeStaleSkillFiles } from "./build-skills.ts";

const temporaryDirectories: string[] = [];

describe("build-skills", () => {
  afterEach(async () => {
    await Promise.all(
      temporaryDirectories.splice(0).map((directory) =>
        fs.rm(directory, { force: true, recursive: true })
      )
    );
  });

  it("removes stale files from published skill directories", async () => {
    const outputDirectory = await fs.mkdtemp(
      path.join(os.tmpdir(), "frakment-skill-output-")
    );
    temporaryDirectories.push(outputDirectory);
    const currentFile = path.join(outputDirectory, "SKILL.md");
    const staleFile = path.join(outputDirectory, "removed-guide.md");
    await fs.writeFile(currentFile, "current");
    await fs.writeFile(staleFile, "stale");

    await removeStaleSkillFiles(outputDirectory, new Set(["SKILL.md"]));

    await expect(fs.readFile(currentFile, "utf8")).resolves.toBe("current");
    await expect(fs.access(staleFile)).rejects.toThrow();
  });
});
