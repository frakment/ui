import { execFileSync, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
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
  it("does not install dependencies or scaffold the removed animation helper", () => {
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
