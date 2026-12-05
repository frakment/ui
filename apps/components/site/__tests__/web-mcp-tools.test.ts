import { afterEach, describe, expect, it, vi } from "vitest";

describe("resolveDocsPath", () => {
  const origin = "https://www.arrafi.dev";

  const loadTools = async () => {
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("SITE_URL", `${origin}/frakment`);
    return import("../web-mcp-tools");
  };

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("prefixes documentation navigation and retains query and hash", async () => {
    const { resolveDocsPath } = await loadTools();

    expect(resolveDocsPath("/docs/installation?tab=cli#setup", origin)).toBe(
      "/frakment/docs/installation?tab=cli#setup"
    );
    expect(resolveDocsPath("/frakment/docs/installation", origin)).toBe(
      "/frakment/docs/installation"
    );
  });

  it.each([
    "https://example.com/docs",
    "//example.com/docs",
    "/account",
    "/docs/../account",
    "/docs%2F..%2Faccount",
    "/docs%252F..%252Faccount",
    "/frakment/account",
  ])("rejects navigation outside the documentation: %s", async (path) => {
    const { resolveDocsPath } = await loadTools();
    expect(resolveDocsPath(path, origin)).toBeNull();
  });

  it("fetches the registry through the production base path", async () => {
    const { fetchRegistry } = await loadTools();
    const controller = new AbortController();
    const fetchMock = vi
      .fn()
      .mockResolvedValue(Response.json({ components: [] }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchRegistry(origin, controller.signal)).resolves.toEqual({
      components: [],
    });
    expect(fetchMock).toHaveBeenCalledWith(`${origin}/frakment/r/index.json`, {
      signal: controller.signal,
    });
  });

  it("opens the LLM index through the production base path", async () => {
    const { llmsIndexPath } = await loadTools();

    expect(llmsIndexPath()).toBe("/frakment/llms.txt");
  });
});
