import { afterEach, describe, expect, it, vi } from "vitest";

const publicSiteUrl = "https://www.arrafi.dev/frakment";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("utility agent skills", () => {
  it("generates focused scroll fade guidance with its public documentation URL", async () => {
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("SITE_URL", publicSiteUrl);

    const { utilitySkillMarkdown } = await import("../utility-skill");
    const markdown = utilitySkillMarkdown("scroll-fade");

    expect(markdown).toContain("name: frakment-utility-scroll-fade");
    expect(markdown).toContain(
      `Read the documentation at ${publicSiteUrl}/docs/utilities/scroll-fade before proposing code.`
    );
    expect(markdown).toContain("not a standalone utility class");
    expect(markdown).toContain("scroll-fade-e");
    expect(markdown).toContain("scroll-fade-none");
    expect(markdown).toContain("CodeBlockContent");
    expect(markdown).not.toContain("localhost");
  });

  it("rejects utility names outside the supported allowlist", async () => {
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("SITE_URL", publicSiteUrl);

    const { isValidUtilitySkillName, utilitySkillMarkdown } = await import(
      "../utility-skill"
    );

    expect(isValidUtilitySkillName("scroll-fade")).toBe(true);
    expect(isValidUtilitySkillName("../scroll-fade")).toBe(false);
    expect(() => utilitySkillMarkdown("../scroll-fade")).toThrow(
      "Invalid utility name"
    );
  });
});
