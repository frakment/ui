import { promises as fs } from "node:fs";
import path from "node:path";

const isWithin = (root: string, target: string): boolean => {
  const relative = path.relative(root, target);
  return (
    relative === "" ||
    (relative !== ".." &&
      !relative.startsWith(`..${path.sep}`) &&
      !path.isAbsolute(relative))
  );
};

const findWorkspaceRoot = async (start: string): Promise<string> => {
  let directory = start;

  while (true) {
    try {
      await fs.access(path.join(directory, "pnpm-workspace.yaml"));
      return directory;
    } catch (error) {
      if (
        typeof error !== "object" ||
        error === null ||
        !("code" in error) ||
        (error.code !== "ENOENT" && error.code !== "ENOTDIR")
      ) {
        throw error;
      }
    }

    const parent = path.dirname(directory);
    if (parent === directory) {
      return start;
    }
    directory = parent;
  }
};

export const readFileFromRoot = async (relativePath: string) => {
  if (
    !relativePath ||
    relativePath.includes("\0") ||
    path.isAbsolute(relativePath) ||
    path.win32.isAbsolute(relativePath)
  ) {
    throw new Error("File path must be relative to the project root");
  }

  const workingDirectory = await fs.realpath(process.cwd());
  const root = await findWorkspaceRoot(workingDirectory);
  const target = path.resolve(workingDirectory, relativePath);
  if (!isWithin(root, target)) {
    throw new Error("File path escapes the project root");
  }

  const realTarget = await fs.realpath(target);
  if (!isWithin(root, realTarget)) {
    throw new Error("File path resolves outside the project root");
  }

  return fs.readFile(realTarget, "utf-8");
};
