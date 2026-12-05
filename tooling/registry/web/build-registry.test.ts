import { execFileSync } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import {
  assertUniqueComponentNames,
  detectImports,
} from "./build-registry.ts";
import { validateManifest } from "./validate-manifest.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "../../../apps");
const repoRoot = path.resolve(__dirname, "../../..");
const buildRegistryScript = path.join(
  repoRoot,
  "tooling/registry/web/build-registry.ts"
);
const outputDir = path.join(rootDir, "public/r");

describe("build-registry", () => {
  it("detects package and registry imports through the TypeScript AST", () => {
    const result = detectImports(`
      import "side-effect-package";
      export { Button } from "@/components/ui/button";
      const lazy = import("lazy-package");
      const legacy = require("legacy-package");
      const example = 'from "not-a-package"';
      // import "comment-only-package";
    `);

    expect(result.external).toEqual([
      "lazy-package",
      "legacy-package",
      "side-effect-package",
    ]);
    expect(result.registry).toEqual(["button"]);
  });

  it("rejects duplicate component slugs before writing output", () => {
    expect(() =>
      assertUniqueComponentNames([
        { name: "button" },
        { name: "button" },
      ])
    ).toThrow('Duplicate component name "button"');
  });

  it("validates SemVer ranges and unique component names", async () => {
    const schema = JSON.parse(
      await fs.readFile(
        path.join(rootDir, "public/schema/frakment.json"),
        "utf8"
      )
    );
    const manifest = JSON.parse(
      await fs.readFile(path.join(rootDir, "frakment.json"), "utf8")
    );
    const component = manifest.components[0];
    const validManifest = {
      ...manifest,
      components: [
        { ...component, dependencies: ["@scope/pkg@>=1.2.0 <2 || ^3.0.0"] },
      ],
    };

    expect(validateManifest(schema, validManifest)).toEqual([]);
    expect(
      validateManifest(schema, {
        ...manifest,
        components: [
          { ...component, dependencies: ["@scope/pkg@^1.2.0suffix"] },
          { ...component },
        ],
      })
    ).toEqual(
      expect.arrayContaining([
        "/components/1/name: duplicates component at index 0",
        "/components/0/dependencies/0: invalid semver range",
      ])
    );
  });

  beforeAll(() => {
    execFileSync("node", [buildRegistryScript], {
      cwd: rootDir,
      stdio: "pipe",
    });
  });

  it("generates public/r/index.json with components", async () => {
    const raw = await fs.readFile(path.join(outputDir, "index.json"), "utf8");
    const index = JSON.parse(raw);

    expect(index.name).toBe("frakment");
    expect(Array.isArray(index.components)).toBe(true);
    expect(index.components.length).toBeGreaterThan(0);
  });

  it("registry manifest counts match source files", async () => {
    const webManifestRaw = await fs.readFile(
      path.join(rootDir, "frakment.json"),
      "utf8"
    );
    const webManifest = JSON.parse(webManifestRaw);
    const webSourceFiles = await fs.readdir(path.join(rootDir, "registry"));

    expect(webManifest.components.length).toBe(
      webSourceFiles.filter((file) => file.endsWith(".tsx")).length
    );
  });

  it("every component has name, version, and deprecated", async () => {
    const raw = await fs.readFile(path.join(outputDir, "index.json"), "utf8");
    const index = JSON.parse(raw);

    for (const c of index.components) {
      expect(c.name, "component missing name").toBeTruthy();
      expect(c).toHaveProperty("version");
      expect(c).toHaveProperty("deprecated");
    }
  });

  it("generates per-component JSON with files array", async () => {
    const raw = await fs.readFile(path.join(outputDir, "button.json"), "utf8");
    const button = JSON.parse(raw);

    expect(button.name).toBe("button");
    expect(Array.isArray(button.files)).toBe(true);
    expect(button.files.length).toBeGreaterThan(0);
    expect(button.files[0]).toHaveProperty("path");
    expect(button.files[0]).toHaveProperty("content");
    expect(button.integrity).toMatch(/^sha256:[a-f0-9]{64}$/u);
    expect(button.dependencies).toEqual(["class-variance-authority@^0.7.1"]);
  });

  it("attachment has registry dependencies on button and shimmer", async () => {
    const raw = await fs.readFile(
      path.join(outputDir, "attachment.json"),
      "utf8"
    );
    const attachment = JSON.parse(raw);

    expect(attachment.registryDependencies).toContain("button");
    expect(attachment.registryDependencies).toContain("shimmer");
  });

  it(
    "removes generated outputs that are no longer in the manifest",
    async () => {
      const staleComponent = path.join(
        outputDir,
        "__stale-registry-test__.json"
      );

      try {
        await fs.writeFile(staleComponent, "{}");

        execFileSync(process.execPath, [buildRegistryScript], {
          cwd: rootDir,
          stdio: "ignore",
        });

        await expect(fs.access(staleComponent)).rejects.toThrow();
      } finally {
        await fs.rm(staleComponent, { force: true });
      }
    },
    15_000
  );
});
