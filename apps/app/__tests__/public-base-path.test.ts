import { afterEach, describe, expect, it, vi } from "vitest";

const origin = "https://www.arrafi.dev";

const useProductionBasePath = () => {
  vi.resetModules();
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("SITE_URL", `${origin}/frakment`);
  vi.stubEnv("VERCEL_ENV", "preview");
};

const request = (path: string) => new Request(`${origin}/frakment${path}`);

const collectHrefs = (value: unknown): string[] => {
  if (Array.isArray(value)) {
    return value.flatMap(collectHrefs);
  }
  if (typeof value !== "object" || value === null) {
    return [];
  }

  return Object.entries(value).flatMap(([key, child]) =>
    key === "href" && typeof child === "string" ? [child] : collectHrefs(child)
  );
};

const expectBasePathUrls = (urls: string[]) => {
  expect(urls.length).toBeGreaterThan(0);
  for (const url of urls) {
    const pathname = new URL(url, origin).pathname;
    expect(pathname === "/frakment" || pathname.startsWith("/frakment/")).toBe(
      true
    );
  }
};

const collectMarkdownLinks = (markdown: string) =>
  [...markdown.matchAll(/\]\(([^)]+)\)/gu)].map((match) => match[1]);

const isLocalUrl = (url: string) => {
  if (url.startsWith("/") && !url.startsWith("//")) {
    return true;
  }

  return URL.canParse(url) && new URL(url).origin === origin;
};

afterEach(() => {
  vi.doUnmock("fumadocs-core/source");
  vi.doUnmock("@/lib/source");
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("production public URLs", () => {
  it("traces dynamically loaded docs sources and workspace root marker", async () => {
    const { default: nextConfig } = await import("../../next.config");

    expect(nextConfig.outputFileTracingIncludes?.["/*"]).toEqual(
      expect.arrayContaining([
        "./examples/**/*",
        "./registry/**/*",
        "../packages/cli/templates/**/*",
        "../pnpm-workspace.yaml",
      ])
    );
    expect(nextConfig.outputFileTracingRoot).toBeTruthy();
  });

  it("prefixes internal MDX links and images with the production base path", async () => {
    useProductionBasePath();
    const { withLocalBasePath } = await import("@/config/base-path");

    expect(withLocalBasePath("/docs/getting-started/installation/manual")).toBe(
      "/frakment/docs/getting-started/installation/manual"
    );
    expect(withLocalBasePath("/examples/example.avif")).toBe(
      "/frakment/examples/example.avif"
    );
    expect(withLocalBasePath("//cdn.example/image.avif")).toBe(
      "//cdn.example/image.avif"
    );
    expect(withLocalBasePath("https://example.com/image.avif")).toBe(
      "https://example.com/image.avif"
    );
  });

  it("does not treat a lookalike host as a local URL", () => {
    expect(isLocalUrl(`${origin}.attacker.example/frakment/docs`)).toBe(false);
  });

  it("prefixes every agent-skill manifest resource URL", async () => {
    useProductionBasePath();
    const { GET } = await import(
      "../.well-known/agent-skills/index.json/route"
    );

    const body = await (
      await GET(request("/.well-known/agent-skills/index.json"))
    ).json();
    expectBasePathUrls(body.skills.map((skill: { url: string }) => skill.url));
  });

  it("prefixes all API-catalog URLs and its HEAD Link header", async () => {
    useProductionBasePath();
    const { GET, HEAD } = await import("../.well-known/api-catalog/route");
    const getResponse = GET(request("/.well-known/api-catalog"));
    const linkset = await getResponse.json();

    expectBasePathUrls([
      ...collectHrefs(linkset),
      ...linkset.linkset.map((entry: { anchor: string }) => entry.anchor),
    ]);

    const headResponse = HEAD(request("/.well-known/api-catalog"));
    expect(headResponse.headers.get("Link")).toBe(
      `<${origin}/frakment/.well-known/api-catalog>; rel="api-catalog"`
    );
  });

  it("prefixes links in the LLM index, homepage markdown, and OpenAPI server", async () => {
    useProductionBasePath();
    vi.doMock("fumadocs-core/source", () => ({
      llms: () => ({
        index: () =>
          "# Docs\n\n[Installation](/docs/getting-started/installation)",
      }),
    }));
    vi.doMock("@/lib/source", () => ({ source: {} }));
    const { GET: getLlms } = await import("../llms.txt/route");

    const llmsText = await (await getLlms(request("/llms.txt"))).text();
    expectBasePathUrls(collectMarkdownLinks(llmsText).filter(isLocalUrl));

    vi.doUnmock("fumadocs-core/source");
    vi.doUnmock("@/lib/source");
    const [{ GET: getHomepage }, { GET: getOpenApi }] = await Promise.all([
      import("../llms.md/content.md/route"),
      import("../openapi.json/route"),
    ]);

    const homepageText = await (
      await getHomepage(request("/llms.md/content.md"))
    ).text();
    expectBasePathUrls(collectMarkdownLinks(homepageText).filter(isLocalUrl));

    const openApi = await (await getOpenApi(request("/openapi.json"))).json();
    expect(openApi.servers[0].url).toBe(`${origin}/frakment`);
    expect(openApi.externalDocs.url).toBe(`${origin}/frakment/mcp`);
  });

  it("publishes base-path-aware links in the site skill and Next headers", async () => {
    useProductionBasePath();
    const [{ GET }, nextConfigModule] = await Promise.all([
      import("../.well-known/agent-skills/site-skill.md/route"),
      import("../../next.config"),
    ]);
    const skill = await (await GET()).text();
    const skillUrls =
      skill.match(/https:\/\/www\.arrafi\.dev\/[^\s)]+/gu) ?? [];
    expectBasePathUrls(skillUrls);

    const nextConfig = nextConfigModule.default;
    if (!(nextConfig.headers && nextConfig.redirects)) {
      throw new Error("The Next config is missing headers or redirects.");
    }
    const headerRules = await nextConfig.headers();
    const homepageRule = headerRules.find(
      (rule: { source: string }) => rule.source === "/frakment/"
    );
    const linkHeader = homepageRule?.headers.find(
      (header: { key: string; value: string }) => header.key === "Link"
    )?.value;
    if (!linkHeader) {
      throw new Error("The homepage response is missing its Link header.");
    }
    expect(
      [...linkHeader.matchAll(/<([^>]+)>/gu)].map((match) => match[1])
    ).toEqual([
      "/frakment/.well-known/api-catalog",
      "/frakment/openapi.json",
      "/frakment/docs",
      "/frakment/mcp",
      "/frakment/.well-known/agent-skills/index.json",
    ]);

    const redirects = await nextConfig.redirects();
    expect(redirects).toContainEqual(
      expect.objectContaining({
        destination: "/docs/getting-started/installation",
        source: "/docs",
      })
    );
    expect(nextConfig.basePath).toBe("/frakment");
  });
});
