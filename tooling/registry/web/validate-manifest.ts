import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../apps"
);

const require = createRequire(path.join(rootDir, "package.json"));
const Ajv = require("ajv/dist/2020.js");
const addFormats = require("ajv-formats");
const { validRange } = require("semver");

export function validateManifest(schema, manifest) {
  const errors = [];
  const ajv = new Ajv({ allErrors: true, strict: false });
  addFormats(ajv);
  const validate = ajv.compile(schema);

  if (!validate(manifest)) {
    for (const err of validate.errors || []) {
      errors.push(`${err.instancePath || "(root)"}: ${err.message}`);
    }
  }

  if (Array.isArray(manifest?.components)) {
    const componentIndexes = new Map();
    manifest.components.forEach((component, index) => {
      if (!component || typeof component.name !== "string") {
        return;
      }
      const previousIndex = componentIndexes.get(component.name);
      if (previousIndex !== undefined) {
        errors.push(
          `/components/${index}/name: duplicates component at index ${previousIndex}`
        );
      } else {
        componentIndexes.set(component.name, index);
      }

      if (Array.isArray(component.dependencies)) {
        component.dependencies.forEach((dependency, dependencyIndex) => {
          if (typeof dependency !== "string") {
            return;
          }
          const separator = dependency.startsWith("@")
            ? dependency.indexOf("@", 1)
            : dependency.indexOf("@");
          const range =
            separator === -1 ? undefined : dependency.slice(separator + 1);
          if (!range || validRange(range) === null) {
            errors.push(
              `/components/${index}/dependencies/${dependencyIndex}: invalid semver range`
            );
          }
        });
      }
    });
  }

  if (Array.isArray(manifest?.skills)) {
    manifest.skills.forEach((skill, index) => {
      if (
        skill &&
        typeof skill.version === "string" &&
        validRange(skill.version) === null
      ) {
        errors.push(`/skills/${index}/version: invalid semver range`);
      }
    });
  }

  return errors;
}

function main() {
  const schema = JSON.parse(
    fs.readFileSync(path.join(rootDir, "public/schema/frakment.json"), "utf8")
  );
  const manifest = JSON.parse(
    fs.readFileSync(path.join(rootDir, "frakment.json"), "utf8")
  );
  const errors = validateManifest(schema, manifest);
  if (errors.length > 0) {
    console.error("Manifest validation failed:");
    for (const error of errors) {
      console.error(`  ${error}`);
    }
    process.exitCode = 1;
    return;
  }
  console.log(`OK Manifest valid (${manifest.components.length} components)`);
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main();
}
