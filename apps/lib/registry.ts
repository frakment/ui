import path from "node:path";

import { readFileFromRoot } from "@/lib/read-file";

export const readOptionalFromRoot = async (
  relativePath: string
): Promise<string | null> => {
  try {
    return await readFileFromRoot(relativePath);
  } catch (error) {
    if (
      error instanceof Error &&
      "code" in error &&
      (error.code === "ENOENT" || error.code === "ENOTDIR")
    ) {
      return null;
    }
    throw error;
  }
};

export const getRegistryUiSourceCandidates = ({ name }: { name: string }) => [
  path.join("registry", `${name}.tsx`),
  path.join("registry", `${name}.ts`),
  path.join("registry", `${name}.js`),
  path.join("registry", `${name}.d.ts`),
];

export const getDemoSource = (name: string): Promise<string | null> =>
  readOptionalFromRoot(path.join("examples", `${name}.tsx`));

export const getRegistrySource = async (
  name: string
): Promise<string | null> => {
  const candidates = getRegistryUiSourceCandidates({ name });

  for (const candidate of candidates) {
    const code = await readOptionalFromRoot(candidate);
    if (code) {
      return code;
    }
  }

  return null;
};

export const getDemoItem = async (
  name: string,
  _styleName: string
): Promise<{ files: { content: string }[] } | null> => {
  const content = await getDemoSource(name);
  if (!content) {
    return null;
  }
  return { files: [{ content }] };
};

export const getRegistryItem = async (
  name: string,
  _styleName: string
): Promise<{ files: { content: string }[] } | null> => {
  const content = await getRegistrySource(name);
  if (!content) {
    return null;
  }
  return { files: [{ content }] };
};

export const getRegistryComponent = (
  name: string,
  _styleName: string
): React.ComponentType | null => {
  const candidates = [`@/components/ui/${name}`, `@/components/${name}`];

  for (const candidate of candidates) {
    try {
      const mod = require(candidate);
      const comp = (mod as { default?: React.ComponentType }).default;
      if (comp) {
        return comp;
      }
    } catch {
      // continue to next candidate
    }
  }

  return null;
};
