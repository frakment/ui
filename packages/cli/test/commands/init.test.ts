import { execFileSync, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const packageRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../.."
);
const cliPath = path.join(packageRoot, "dist", "bin", "index.js");

describe("frakment init", () => {
  it("replaces global CSS and avoids installing or scaffolding removed helpers", () => {
    const projectRoot = mkdtempSync(path.join(os.tmpdir(), "frakment-init-"));

    try {
      mkdirSync(path.join(projectRoot, "app"), { recursive: true });
      const binPath = path.join(projectRoot, "bin");
      const installMarker = path.join(projectRoot, "installer-called");
      mkdirSync(binPath);
      const installerName = process.platform === "win32" ? "npm.cmd" : "npm";
      const installerPath = path.join(binPath, installerName);
      const installerScript =
        process.platform === "win32"
          ? `@echo off\r\necho called>"${installMarker}"\r\nexit /b 0\r\n`
          : `#!/bin/sh\nprintf called > ${JSON.stringify(installMarker)}\n`;
      writeFileSync(installerPath, installerScript, { mode: 0o755 });

      writeFileSync(
        path.join(projectRoot, "app", "globals.css"),
        '@import "tailwindcss";\n\n:root { --background: hotpink; }\n'
      );
      writeFileSync(
        path.join(projectRoot, "package.json"),
        JSON.stringify({
          dependencies: {
            "class-variance-authority": "^0.7.1",
            clsx: "^2.1.1",
            "lucide-react": "^0.0.0",
            "tailwind-merge": "^3.0.0",
          },
        })
      );

      const pathKey =
        Object.keys(process.env).find((key) => key.toLowerCase() === "path") ??
        "PATH";
      execFileSync(process.execPath, [cliPath, "init"], {
        cwd: projectRoot,
        encoding: "utf8",
        env: {
          ...process.env,
          [pathKey]: [binPath, process.env[pathKey] ?? ""].join(path.delimiter),
        },
      });

      const libPath = path.join(projectRoot, "lib");
      expect(existsSync(path.join(libPath, "utils.ts"))).toBe(true);
      expect(existsSync(path.join(libPath, "motion.ts"))).toBe(true);
      expect(existsSync(path.join(libPath, "animation.ts"))).toBe(false);
      expect(existsSync(installMarker)).toBe(false);
      const generatedCss = readFileSync(
        path.join(projectRoot, "app", "globals.css"),
        "utf8"
      );
      expect(generatedCss).toContain('@import "tailwindcss" important;');
      expect(generatedCss).toContain("@custom-variant dark (&:is(.dark *));");
      expect(generatedCss).toContain("--background: oklch(1 0 0);");
      expect(generatedCss).not.toContain("@keyframes");
      expect(generatedCss).not.toContain("@property");
      expect(generatedCss).not.toContain("hotpink");
      expect(generatedCss).not.toContain("FRAKMENT THEME");

      const themeTemplate = readFileSync(
        path.join(packageRoot, "templates", "theme.css"),
        "utf8"
      );
      expect(themeTemplate).not.toContain("@custom-variant");
      expect(themeTemplate).not.toContain("@keyframes");
      expect(themeTemplate).not.toContain("@property");
      expect(readFileSync(path.join(libPath, "motion.ts"), "utf8")).toContain(
        "export function installFrakmentComponentStyles("
      );
    } finally {
      rmSync(projectRoot, { force: true, recursive: true });
    }
  });

  it("adds component style support without replacing an existing motion helper", () => {
    const projectRoot = mkdtempSync(path.join(os.tmpdir(), "frakment-init-"));

    try {
      mkdirSync(path.join(projectRoot, "app"), { recursive: true });
      mkdirSync(path.join(projectRoot, "lib"));
      writeFileSync(
        path.join(projectRoot, "app", "globals.css"),
        '@import "tailwindcss";\n'
      );
      writeFileSync(
        path.join(projectRoot, "package.json"),
        JSON.stringify({
          dependencies: {
            "class-variance-authority": "^0.7.1",
            clsx: "^2.1.1",
            "lucide-react": "^0.0.0",
            "tailwind-merge": "^3.0.0",
          },
        })
      );
      writeFileSync(
        path.join(projectRoot, "lib", "motion.ts"),
        'export const existingMotionHelper = "preserved";\n'
      );

      execFileSync(process.execPath, [cliPath, "init"], {
        cwd: projectRoot,
        encoding: "utf8",
      });

      const motion = readFileSync(
        path.join(projectRoot, "lib", "motion.ts"),
        "utf8"
      );
      expect(motion).toContain(
        'export const existingMotionHelper = "preserved";'
      );
      expect(motion).toContain(
        "export function installFrakmentComponentStyles("
      );
    } finally {
      rmSync(projectRoot, { force: true, recursive: true });
    }
  });

  it("refuses to write generated files through a directory symlink", () => {
    const projectRoot = mkdtempSync(path.join(os.tmpdir(), "frakment-init-"));
    const outsideRoot = mkdtempSync(
      path.join(os.tmpdir(), "frakment-outside-")
    );

    try {
      mkdirSync(path.join(projectRoot, "app"), { recursive: true });
      writeFileSync(
        path.join(projectRoot, "app", "globals.css"),
        '@import "tailwindcss";\n'
      );
      writeFileSync(
        path.join(projectRoot, "package.json"),
        JSON.stringify({ dependencies: {} })
      );
      symlinkSync(outsideRoot, path.join(projectRoot, "lib"), "junction");

      expect(() =>
        execFileSync(process.execPath, [cliPath, "init"], {
          cwd: projectRoot,
          encoding: "utf8",
          stdio: "ignore",
        })
      ).toThrow();
      expect(existsSync(path.join(outsideRoot, "utils.ts"))).toBe(false);
    } finally {
      rmSync(projectRoot, { force: true, recursive: true });
      rmSync(outsideRoot, { force: true, recursive: true });
    }
  });

  it("returns a failure when dependency installation fails", () => {
    const projectRoot = mkdtempSync(path.join(os.tmpdir(), "frakment-init-"));

    try {
      mkdirSync(path.join(projectRoot, "app"), { recursive: true });
      const binPath = path.join(projectRoot, "bin");
      mkdirSync(binPath);
      writeFileSync(
        path.join(binPath, process.platform === "win32" ? "npm.cmd" : "npm"),
        process.platform === "win32"
          ? "@echo off\r\nexit /b 1\r\n"
          : "#!/bin/sh\nexit 1\n",
        { mode: 0o755 }
      );
      writeFileSync(
        path.join(projectRoot, "app", "globals.css"),
        '@import "tailwindcss";\n'
      );
      writeFileSync(
        path.join(projectRoot, "package.json"),
        JSON.stringify({ dependencies: {} })
      );

      const pathKey =
        Object.keys(process.env).find((key) => key.toLowerCase() === "path") ??
        "PATH";
      const result = spawnSync(process.execPath, [cliPath, "init"], {
        cwd: projectRoot,
        encoding: "utf8",
        env: {
          ...process.env,
          [pathKey]: [binPath, process.env[pathKey] ?? ""].join(path.delimiter),
        },
      });

      expect(result.status).toBe(1);
      expect(result.stdout + result.stderr).not.toContain(
        "Project initialization completed"
      );
    } finally {
      rmSync(projectRoot, { force: true, recursive: true });
    }
  });
});
