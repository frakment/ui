import { randomUUID } from "node:crypto";
import {
  link,
  lstat,
  mkdir,
  realpath,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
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

const isPathMissing = (error: unknown): boolean =>
  error instanceof Error && "code" in error && error.code === "ENOENT";

export async function resolveSafePath(
  cwd: string,
  relativePath: string
): Promise<string> {
  if (typeof relativePath !== "string" || relativePath.length === 0) {
    throw new Error("Invalid file path in registry payload");
  }
  if (relativePath.includes("\0")) {
    throw new Error(`Null byte in path: ${relativePath}`);
  }
  if (
    path.isAbsolute(relativePath) ||
    path.win32.isAbsolute(relativePath) ||
    /^[a-zA-Z]:/u.test(relativePath)
  ) {
    throw new Error(`Absolute path rejected: ${relativePath}`);
  }
  if (relativePath.split(/[\\/]/u).some((segment) => segment === "..")) {
    throw new Error(`Parent traversal rejected: ${relativePath}`);
  }

  const root = await realpath(path.resolve(cwd));
  const target = path.resolve(root, relativePath);
  if (!isWithin(root, target)) {
    throw new Error(`Path escapes project root: ${relativePath}`);
  }

  let existingAncestor = path.dirname(target);
  let realAncestor: string;
  while (true) {
    try {
      realAncestor = await realpath(existingAncestor);
      break;
    } catch (error) {
      if (!isPathMissing(error)) {
        throw error;
      }
      const parent = path.dirname(existingAncestor);
      if (parent === existingAncestor) {
        throw error;
      }
      existingAncestor = parent;
    }
  }

  if (!isWithin(root, realAncestor)) {
    throw new Error(`Symlink escape rejected: ${relativePath}`);
  }

  const canonicalTarget = path.resolve(
    realAncestor,
    path.relative(existingAncestor, target)
  );
  if (!isWithin(root, canonicalTarget)) {
    throw new Error(`Path escapes project root: ${relativePath}`);
  }

  try {
    if ((await lstat(target)).isSymbolicLink()) {
      throw new Error(`Symlink target rejected: ${relativePath}`);
    }
  } catch (error) {
    if (!isPathMissing(error)) {
      throw error;
    }
  }

  return canonicalTarget;
}

export async function writeFileWithinProject(
  cwd: string,
  relativePath: string,
  contents: string | Uint8Array,
  overwrite = true
): Promise<string> {
  const initialTarget = await resolveSafePath(cwd, relativePath);
  await mkdir(path.dirname(initialTarget), { recursive: true });

  const target = await resolveSafePath(cwd, relativePath);
  const parent = await realpath(path.dirname(target));
  const root = await realpath(path.resolve(cwd));
  if (!isWithin(root, parent)) {
    throw new Error(`Symlink escape rejected: ${relativePath}`);
  }
  const canonicalTarget = path.join(parent, path.basename(target));
  const temporary = path.join(parent, `.frakment-${randomUUID()}.tmp`);

  await writeFile(temporary, contents, { flag: "wx" });
  try {
    if (overwrite) {
      await rename(temporary, canonicalTarget);
    } else {
      await link(temporary, canonicalTarget);
    }
  } finally {
    await rm(temporary, { force: true });
  }

  return canonicalTarget;
}
