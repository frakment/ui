import { spawn } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const testDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(testDir, "../../../../");
const cliPath = path.join(repoRoot, "packages/cli/dist/bin/index.js");
const buttonPayload = JSON.parse(
  readFileSync(path.join(repoRoot, "apps/public/r/button.json"), "utf8")
);

describe("frakment add", () => {
  it("rejects an incompatible declared dependency before writing component files", async () => {
    const projectRoot = mkdtempSync(path.join(os.tmpdir(), "frakment-range-"));
    const server = createServer((_request, response) => {
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify(buttonPayload));
    });

    try {
      await new Promise<void>((resolve, reject) => {
        server.once("error", reject);
        server.listen(0, "127.0.0.1", resolve);
      });
      const address = server.address();
      if (!address || typeof address === "string") {
        throw new Error("Could not start the test registry");
      }

      writeFileSync(
        path.join(projectRoot, "package.json"),
        JSON.stringify({
          dependencies: { "class-variance-authority": "^0.5.0" },
        })
      );
      writeFileSync(
        path.join(projectRoot, "components.json"),
        JSON.stringify({ registry: `http://127.0.0.1:${address.port}` })
      );

      const child = spawn(
        process.execPath,
        [
          cliPath,
          "add",
          "button",
          "--allow-untrusted-registry",
          "--skip-dependencies",
        ],
        { cwd: projectRoot }
      );
      const output: string[] = [];
      child.stdout?.on("data", (chunk: Buffer) =>
        output.push(chunk.toString())
      );
      child.stderr?.on("data", (chunk: Buffer) =>
        output.push(chunk.toString())
      );
      const status = await new Promise<number | null>((resolve, reject) => {
        child.once("error", reject);
        child.once("close", resolve);
      });

      expect(status).toBe(1);
      expect(output.join("")).toContain(
        'Dependency "class-variance-authority" is declared as ^0.5.0'
      );
      expect(
        existsSync(path.join(projectRoot, "components/ui/button.tsx"))
      ).toBe(false);
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
      rmSync(projectRoot, { force: true, recursive: true });
    }
  });

  it("returns a failure when dependency installation fails", async () => {
    const projectRoot = mkdtempSync(path.join(os.tmpdir(), "frakment-add-"));
    const binPath = path.join(projectRoot, "bin");
    const server = createServer((_request, response) => {
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify(buttonPayload));
    });

    try {
      await new Promise<void>((resolve, reject) => {
        server.once("error", reject);
        server.listen(0, "127.0.0.1", resolve);
      });
      const address = server.address();
      if (!address || typeof address === "string") {
        throw new Error("Could not start the test registry");
      }

      mkdirSync(binPath);
      writeFileSync(
        path.join(binPath, process.platform === "win32" ? "npm.cmd" : "npm"),
        process.platform === "win32"
          ? "@echo off\r\nexit /b 1\r\n"
          : "#!/bin/sh\nexit 1\n",
        { mode: 0o755 }
      );
      writeFileSync(
        path.join(projectRoot, "package.json"),
        JSON.stringify({ dependencies: {} })
      );
      writeFileSync(
        path.join(projectRoot, "components.json"),
        JSON.stringify({ registry: `http://127.0.0.1:${address.port}` })
      );

      const pathKey =
        Object.keys(process.env).find((key) => key.toLowerCase() === "path") ??
        "PATH";
      const runAdd = async (args: string[]) => {
        const child = spawn(
          process.execPath,
          [cliPath, "add", "button", ...args],
          {
            cwd: projectRoot,
            env: {
              ...process.env,
              [pathKey]: [binPath, process.env[pathKey] ?? ""].join(
                path.delimiter
              ),
            },
          }
        );
        const output: string[] = [];
        child.stdout?.on("data", (chunk: Buffer) =>
          output.push(chunk.toString())
        );
        child.stderr?.on("data", (chunk: Buffer) =>
          output.push(chunk.toString())
        );
        const status = await new Promise<number | null>((resolve, reject) => {
          child.once("error", reject);
          child.once("close", resolve);
        });
        return { output: output.join(""), status };
      };

      const untrustedRun = await runAdd([]);
      expect(untrustedRun.status).toBe(1);
      expect(untrustedRun.output).toContain(`127.0.0.1:${address.port}`);
      expect(untrustedRun.output).toContain("signature trust");
      expect(
        existsSync(path.join(projectRoot, "components/ui/button.tsx"))
      ).toBe(false);

      const allowedRun = await runAdd(["--allow-untrusted-registry"]);
      expect(allowedRun.status).toBe(1);
      expect(allowedRun.output).toContain("Failed to install dependencies.");
      expect(
        existsSync(path.join(projectRoot, "components/ui/button.tsx"))
      ).toBe(true);
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
      rmSync(projectRoot, { force: true, recursive: true });
    }
  });
});
