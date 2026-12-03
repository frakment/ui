import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";

import chalk from "chalk";
import ora from "ora";

import { findProjectRoot } from "../utils/detect.ts";
import { logger } from "../utils/logger.ts";
import { resolveRegistryUrl } from "./add.ts";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const isRegistryIndex = (
  value: unknown
): value is { components: Array<{ name: string; description?: string }> } =>
  isRecord(value) &&
  Array.isArray(value.components) &&
  value.components.every(
    (component) =>
      isRecord(component) &&
      typeof component.name === "string" &&
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(component.name) &&
      (component.description === undefined ||
        typeof component.description === "string")
  );

export async function list(options: { registry?: string }) {
  let cwd: string;
  const preflight = ora("Preflight checks").start();
  try {
    cwd = findProjectRoot(process.cwd());
    preflight.succeed("Preflight checks. Found project root.");
  } catch (error) {
    preflight.fail(error instanceof Error ? error.message : "Unknown error");
    process.exit(1);
  }

  const configPath = path.join(cwd, "components.json");
  if (!existsSync(configPath)) {
    logger.error(`${chalk.red("Error:")} components.json not found.`);
    logger.info("Run `frakment init` first.");
    process.exit(1);
  }

  let registryUrl: string;
  try {
    const configRaw = await readFile(configPath, "utf-8");
    const config = JSON.parse(configRaw.replace(/^\uFEFF/u, ""));
    registryUrl = resolveRegistryUrl(config, options);
  } catch (error) {
    logger.error(
      error instanceof Error ? error.message : "Invalid components.json."
    );
    process.exit(1);
  }
  const s = ora("Fetching components").start();

  let index: {
    components: Array<{ name: string; description?: string }>;
  };
  try {
    const res = await fetch(`${registryUrl}/index.json`, {
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const response: unknown = await res.json();
    if (!isRegistryIndex(response)) {
      throw new Error("Registry index has an invalid shape");
    }
    index = response;
  } catch (error) {
    s.fail(
      `Failed to fetch component list: ${error instanceof Error ? error.message : "unknown error"}`
    );
    process.exit(1);
  }
  s.succeed(`Found ${index.components.length} component(s).`);

  if (!index.components.length) {
    logger.break();
    logger.log(chalk.dim("No components available yet."));
    return;
  }

  const nameWidth = Math.max(...index.components.map((c) => c.name.length));
  logger.break();
  for (const c of index.components) {
    logger.log(
      `  ${chalk.cyan(c.name.padEnd(nameWidth))}  ${chalk.dim(c.description ?? "")}`
    );
  }
  logger.break();
  logger.log(`Add one with ${chalk.cyan("frakment add <name>")}`);
  logger.break();
}
