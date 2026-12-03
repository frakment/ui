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

export const readFileFromRoot = async (relativePath: string) => {
  if (
    !relativePath ||
    relativePath.includes("\0") ||
    path.isAbsolute(relativePath) ||
    path.win32.isAbsolute(relativePath)
  ) {
    throw new Error("File path must be relative to the project root");
  }

  const root = await fs.realpath(process.cwd());
  const target = path.resolve(root, relativePath);
  if (!isWithin(root, target)) {
    throw new Error("File path escapes the project root");
  }

  const realTarget = await fs.realpath(target);
  if (!isWithin(root, realTarget)) {
    throw new Error("File path resolves outside the project root");
  }

  return fs.readFile(realTarget, "utf-8");
};
