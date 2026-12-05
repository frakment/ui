import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

import {
  intersects,
  Range,
  satisfies,
  subset,
  valid,
  validRange,
} from "semver";

export interface RegistryDependencySource {
  component: string;
  specification: string;
}

export interface DependencyRequirement {
  constraints: RegistryDependencySource[];
  name: string;
  range: string;
}

export interface ProjectDependencies {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
}

export interface DependencyInstallPlan {
  packagesToAdd: string[];
  packagesToInstall: string[];
}

function getPackageVersion(packageJsonPath: string, packageName: string) {
  if (!existsSync(packageJsonPath)) {
    return;
  }

  const packageJson: unknown = JSON.parse(
    readFileSync(packageJsonPath, "utf8")
  );
  if (
    typeof packageJson === "object" &&
    packageJson !== null &&
    "name" in packageJson &&
    packageJson.name === packageName &&
    "version" in packageJson &&
    typeof packageJson.version === "string"
  ) {
    return packageJson.version;
  }
}

export function getInstalledDependencyVersion(
  projectRoot: string,
  packageName: string
): string | undefined {
  const requireFromProject = createRequire(
    path.join(projectRoot, "package.json")
  );
  let resolvedPath: string;

  try {
    resolvedPath = requireFromProject.resolve(packageName);
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "ERR_PACKAGE_PATH_NOT_EXPORTED"
    ) {
      resolvedPath = "";
    } else if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "MODULE_NOT_FOUND"
    ) {
      resolvedPath = "";
    } else {
      throw error;
    }
  }

  if (resolvedPath) {
    let directory = path.dirname(resolvedPath);
    while (true) {
      const version = getPackageVersion(
        path.join(directory, "package.json"),
        packageName
      );
      if (version !== undefined) {
        return version;
      }

      const parentDirectory = path.dirname(directory);
      if (parentDirectory === directory) {
        break;
      }
      directory = parentDirectory;
    }
  }

  let directory = projectRoot;
  while (true) {
    const packageJsonPath = path.join(
      directory,
      "node_modules",
      ...packageName.split("/"),
      "package.json"
    );
    const version = getPackageVersion(packageJsonPath, packageName);
    if (version !== undefined) {
      return version;
    }

    const parentDirectory = path.dirname(directory);
    if (parentDirectory === directory) {
      return undefined;
    }
    directory = parentDirectory;
  }
}

export function getDependencyName(specification: string): string {
  const separator = specification.startsWith("@")
    ? specification.indexOf("@", 1)
    : specification.indexOf("@");
  return separator === -1 ? specification : specification.slice(0, separator);
}

function parseRegistryDependency(
  specification: string,
  component: string
): { name: string; range: string } {
  const name = getDependencyName(specification);
  const rangeStart = specification.startsWith("@")
    ? specification.indexOf("@", 1)
    : specification.indexOf("@");
  const sourceRange =
    rangeStart === -1 ? "*" : specification.slice(rangeStart + 1);
  const range = validRange(sourceRange);

  if (!range) {
    throw new Error(
      `Component "${component}" declares "${specification}" with an invalid SemVer range.`
    );
  }

  return { name, range };
}

export function intersectSemverRanges(ranges: string[]): string | null {
  if (ranges.length === 0) {
    return "*";
  }

  let alternatives: string[][] = [[]];

  for (const rangeText of ranges) {
    const nextAlternatives = new Range(rangeText).set.map((comparators) =>
      comparators.map((comparator) => comparator.value).filter(Boolean)
    );
    const intersections: string[][] = [];

    for (const current of alternatives) {
      for (const next of nextAlternatives) {
        const combined = [...new Set([...current, ...next])].sort();
        if (intersects(combined.join(" ") || "*", "*")) {
          intersections.push(combined);
        }
      }
    }

    const uniqueIntersections = new Map<string, string[]>();
    for (const intersection of intersections) {
      const key = [...intersection].sort().join(" ");
      uniqueIntersections.set(key, intersection);
    }
    alternatives = [...uniqueIntersections.values()];

    if (alternatives.length === 0) {
      return null;
    }
  }

  return alternatives
    .map((comparators) => comparators.join(" ") || "*")
    .sort()
    .join(" || ");
}

export function resolveDependencyRequirements(
  sources: RegistryDependencySource[]
): DependencyRequirement[] {
  const constraintsByName = new Map<
    string,
    Array<RegistryDependencySource & { range: string }>
  >();

  for (const source of sources) {
    const { name, range } = parseRegistryDependency(
      source.specification,
      source.component
    );
    const constraints = constraintsByName.get(name) ?? [];
    constraints.push({ ...source, range });
    constraintsByName.set(name, constraints);
  }

  return [...constraintsByName.entries()]
    .map(([name, constraints]) => {
      const range = intersectSemverRanges(
        constraints.map((constraint) => constraint.range)
      );
      if (!range) {
        const details = constraints
          .map(
            ({ component, specification }) =>
              `${component} requires ${specification}`
          )
          .sort()
          .join("; ");
        throw new Error(
          `Dependency conflict for "${name}": ${details}. No version satisfies all component requirements.`
        );
      }

      return { constraints, name, range };
    })
    .sort((left, right) =>
      left.name < right.name ? -1 : left.name > right.name ? 1 : 0
    );
}

export function resolveDependencyInstallPlan(
  requirements: DependencyRequirement[],
  projectDependencies: ProjectDependencies,
  installedVersions: ReadonlyMap<string, string | undefined>
): DependencyInstallPlan {
  const packagesToAdd: string[] = [];
  const packagesToInstall: string[] = [];

  for (const requirement of requirements) {
    const requiredBy = [
      ...new Set(requirement.constraints.map(({ component }) => component)),
    ]
      .sort()
      .join(", ");
    const declarations = [
      projectDependencies.dependencies?.[requirement.name],
      projectDependencies.devDependencies?.[requirement.name],
      projectDependencies.optionalDependencies?.[requirement.name],
      projectDependencies.peerDependencies?.[requirement.name],
    ].filter((declaration): declaration is string => declaration !== undefined);

    if (declarations.length === 0) {
      packagesToAdd.push(`${requirement.name}@${requirement.range}`);
      packagesToInstall.push(requirement.name);
      continue;
    }

    const declaredRanges = declarations.map((declaration) =>
      validRange(declaration)
    );
    if (declaredRanges.some((range) => range === null)) {
      throw new Error(
        `Dependency "${requirement.name}" has a non-SemVer version in package.json and cannot be checked against ${requirement.range}, required by ${requiredBy}. Use a compatible SemVer range or resolve it manually.`
      );
    }

    const declaredRange = intersectSemverRanges(
      declaredRanges.filter((range): range is string => range !== null)
    );
    if (!(declaredRange && intersects(declaredRange, requirement.range))) {
      throw new Error(
        `Dependency "${requirement.name}" is declared as ${declarations.join(" and ")}, but components ${requiredBy} require ${requirement.range}. Update its package.json range to a compatible version and reinstall it.`
      );
    }

    if (!subset(declaredRange, requirement.range)) {
      throw new Error(
        `Dependency "${requirement.name}" is declared as ${declarations.join(" and ")}, which allows versions outside the required range ${requirement.range} from components ${requiredBy}. Narrow its package.json range, reinstall it, and retry.`
      );
    }

    const installedVersion = installedVersions.get(requirement.name);
    if (installedVersion === undefined) {
      packagesToInstall.push(requirement.name);
      continue;
    }

    if (!valid(installedVersion)) {
      throw new Error(
        `Installed dependency "${requirement.name}" has an invalid version "${installedVersion}". Reinstall it using a version that satisfies ${requirement.range}.`
      );
    }

    if (!satisfies(installedVersion, declaredRange)) {
      throw new Error(
        `Installed dependency "${requirement.name}@${installedVersion}" does not satisfy package.json range ${declaredRange}. Reinstall the declared dependency before adding components.`
      );
    }

    if (!satisfies(installedVersion, requirement.range)) {
      throw new Error(
        `Installed dependency "${requirement.name}@${installedVersion}" does not satisfy component requirement ${requirement.range}. Upgrade it to a compatible version and retry.`
      );
    }
  }

  return { packagesToAdd, packagesToInstall };
}
