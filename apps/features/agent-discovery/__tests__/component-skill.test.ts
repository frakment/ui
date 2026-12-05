import { afterEach, describe, expect, it, vi } from "vitest";

const publicSiteUrl = "https://www.arrafi.dev/frakment";

const loadSkills = async () => {
  vi.resetModules();
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("SITE_URL", publicSiteUrl);

  const [componentSkill, siteSkill] = await Promise.all([
    import("../component-skill"),
    import("../site-agent-skill"),
  ]);
  return { ...componentSkill, ...siteSkill };
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("component agent skills", () => {
  it("generates a component-specific skill with valid frontmatter", async () => {
    const { componentSkillMarkdown } = await loadSkills();
    const markdown = componentSkillMarkdown("button");

    expect(markdown).toContain("name: frakment-component-button");
    expect(markdown).toContain(
      'description: "Read-only guidance for the Frakment button component."'
    );
    expect(markdown).toContain(
      `Read the component documentation at ${publicSiteUrl}/docs/components/button.`
    );
    expect(markdown).not.toContain("localhost");
    expect(markdown).toContain("view_component");
  });

  it("uses public URLs in the site skill", async () => {
    const { siteAgentSkillMd } = await loadSkills();
    expect(siteAgentSkillMd).toContain(`- Base URL: ${publicSiteUrl}`);
    expect(siteAgentSkillMd).not.toContain("localhost");
  });

  it("rejects component names that could alter the skill URI", async () => {
    const { componentSkillMarkdown, isValidComponentName } = await loadSkills();
    expect(() => componentSkillMarkdown("../button")).toThrow(
      "Invalid component name"
    );
    expect(isValidComponentName("button")).toBe(true);
    expect(isValidComponentName("x".repeat(64))).toBe(false);
  });
});
