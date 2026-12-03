import { describe, expect, it } from "vitest";

import { resolveDocsPath } from "../web-mcp-tools";

describe("resolveDocsPath", () => {
  const origin = "https://www.arrafi.dev";

  it("allows same-origin documentation paths and retains query and hash", () => {
    expect(resolveDocsPath("/docs/installation?tab=cli#setup", origin)).toBe(
      "/docs/installation?tab=cli#setup"
    );
  });

  it.each([
    "https://example.com/docs",
    "//example.com/docs",
    "/account",
    "/docs/../account",
    "/docs%2F..%2Faccount",
    "/docs%252F..%252Faccount",
  ])("rejects navigation outside the documentation: %s", (path) => {
    expect(resolveDocsPath(path, origin)).toBeNull();
  });
});
