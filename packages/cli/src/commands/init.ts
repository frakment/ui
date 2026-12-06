import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";

import chalk from "chalk";
import { execa } from "execa";
import ora from "ora";
import prompts from "prompts";

import {
  detectGlobalsCss,
  detectPackageManager,
  findProjectRoot,
} from "../utils/detect.ts";
import { logger } from "../utils/logger.ts";
import { resolveSafePath, writeFileWithinProject } from "../utils/safe-path.ts";

const __dirname = import.meta.dirname;
const templatesDir = path.resolve(__dirname, "../../templates");

const defaultRegistry = "https://www.arrafi.dev/frakment/r";
const configFile = "components.json";

export async function init() {
  let cwd: string;
  const preflight = ora("Preflight checks").start();
  try {
    cwd = findProjectRoot(process.cwd());
    preflight.succeed("Preflight checks. Found project root.");
  } catch (error) {
    preflight.fail(error instanceof Error ? error.message : "Unknown error");
    process.exit(1);
  }

  const cssPath = detectGlobalsCss(cwd);
  const cssFullPath = await resolveSafePath(cwd, cssPath);
  const cssCheck = ora("Verifying Tailwind CSS config").start();
  if (!existsSync(cssFullPath)) {
    cssCheck.fail(`CSS file not found: ${cssPath}`);
    logger.error("Frakment needs an existing Tailwind v4 entry file.");
    process.exit(1);
  }
  const css = (await readFile(cssFullPath, "utf-8")).replace(/^\uFEFF/u, "");
  if (!/^@import\s+["']tailwindcss(\/|["'])/mu.test(css)) {
    cssCheck.fail("Frakment requires Tailwind v4.");
    logger.error(`Could not find @import "tailwindcss" in ${cssPath}`);
    process.exit(1);
  }
  cssCheck.succeed(
    `Verifying Tailwind CSS config. Found ${chalk.cyan("v4")} in ${chalk.cyan(cssPath)}.`
  );

  const configPath = await resolveSafePath(cwd, configFile);
  const configExists = existsSync(configPath);
  let shouldWriteConfig = !configExists;
  if (configExists) {
    const { overwrite } = await prompts({
      initial: false,
      message: `${configFile} already exists. Overwrite?`,
      name: "overwrite",
      type: "confirm",
    });
    if (overwrite === undefined) {
      logger.break();
      logger.info("Cancelled.");
      process.exit(0);
    }
    shouldWriteConfig = overwrite === true;
    if (!shouldWriteConfig) {
      logger.break();
      logger.info(`Keeping existing ${configFile}.`);
    }
  }

  if (shouldWriteConfig) {
    const s = ora("Writing components.json").start();
    const template = JSON.parse(
      await readFile(path.join(templatesDir, "components.json"), "utf-8")
    );
    const config = {
      ...template,
      registry: defaultRegistry,
      tailwind: { ...template.tailwind, css: cssPath },
    };
    await writeFileWithinProject(
      cwd,
      configFile,
      `${JSON.stringify(config, null, 2)}\n`
    );
    s.succeed("Writing components.json.");
  }
  const themeSpinner = ora(
    "Replacing global CSS with the Frakment theme"
  ).start();
  const themeContent = await readFile(
    path.join(templatesDir, "theme.css"),
    "utf-8"
  );
  const generatedCss = `@import "tailwindcss" important;\n\n@custom-variant dark (&:is(.dark *));\n\n${themeContent.trim()}\n`;
  await writeFileWithinProject(cwd, cssPath, generatedCss);
  themeSpinner.succeed(`Replaced ${cssPath} with the Frakment design system.`);
  const utilsPath = await resolveSafePath(cwd, "lib/utils.ts");
  if (!existsSync(utilsPath)) {
    const s = ora("Creating lib/utils.ts").start();
    await writeFileWithinProject(
      cwd,
      "lib/utils.ts",
      `import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
`
    );
    s.succeed("Created 1 file:");
    logger.log("  - lib/utils.ts");
  }

  const motionPath = await resolveSafePath(cwd, "lib/motion.ts");
  const motionTemplate = await readFile(
    path.join(templatesDir, "lib/motion.ts"),
    "utf-8"
  );
  if (existsSync(motionPath)) {
    const existingMotion = await readFile(motionPath, "utf-8");
    if (
      !existingMotion.includes(
        "export function installFrakmentComponentStyles("
      )
    ) {
      const helperStart = motionTemplate.indexOf(
        "const frakmentInstalledComponentStyles"
      );
      const helperEnd = motionTemplate.indexOf(
        "\nconst durationRegex",
        helperStart
      );
      if (helperStart < 0 || helperEnd < 0) {
        throw new Error("Could not locate component style helper in template.");
      }
      const helper = motionTemplate.slice(helperStart, helperEnd).trim();
      const updatedMotion = `${existingMotion.trimEnd()}\n\n${helper}\n`;
      const s = ora("Updating lib/motion.ts").start();
      await writeFileWithinProject(cwd, "lib/motion.ts", updatedMotion);
      s.succeed("Updated lib/motion.ts with component style support.");
    }
  } else {
    const s = ora("Creating lib/motion.ts").start();
    await writeFileWithinProject(cwd, "lib/motion.ts", motionTemplate);
    s.succeed("Created 1 file:");
    logger.log("  - lib/motion.ts");
  }

  const pkgPath = path.join(cwd, "package.json");
  const pkgRaw = await readFile(pkgPath, "utf-8");
  const pkg = JSON.parse(pkgRaw.replace(/^\uFEFF/u, ""));
  const allDeps = { ...pkg.dependencies, ...pkg.devDependencies };
  const missing = [
    "clsx",
    "tailwind-merge",
    "class-variance-authority",
    "lucide-react",
  ].filter((d) => !allDeps[d]);

  if (missing.length > 0) {
    const s = ora("Installing dependencies").start();
    const pm = detectPackageManager(cwd);
    try {
      const args = pm === "npm" ? ["install", ...missing] : ["add", ...missing];
      await execa(pm, args, { cwd, stdio: "ignore" });
      s.succeed(`Installed ${missing.length} package(s).`);
    } catch (error) {
      s.fail("Failed to install dependencies.");
      logger.warn(error instanceof Error ? error.message : "Unknown error");
      process.exitCode = 1;
      return;
    }
  }

  logger.break();
  logger.log(
    `${chalk.green("Success!")} Project initialization completed. You may now add components.`
  );
  logger.break();
}
