import { describe, expect, it } from "vitest";

import { readFileFromRoot } from "../read-file";

describe("readFileFromRoot", () => {
  it("rejects paths that escape the project root", async () => {
    await expect(readFileFromRoot("../../../outside.txt")).rejects.toThrow(
      "File path escapes the project root"
    );
  });

  it("allows paths to files elsewhere in the workspace", async () => {
    await expect(
      readFileFromRoot("../../packages/cli/templates/lib/motion.ts")
    ).resolves.toContain("export function parseMotion");
  });

  it("rejects absolute paths", async () => {
    await expect(readFileFromRoot("C:\\outside.txt")).rejects.toThrow(
      "File path must be relative to the project root"
    );
  });
});
