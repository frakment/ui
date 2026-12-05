import { describe, expect, it } from "vitest";

import { publicSiteOrigin } from "@/config/site";
import {
  componentSkillMarkdown,
  isValidComponentName,
} from "../component-skill";
import { siteAgentSkillMd } from "../site-agent-skill";

describe("component agent skills", () => {
  it("generates a component-specific skill with valid frontmatter", () => {
    const markdown = componentSkillMarkdown("button");

    expect(markdown).toContain("name: frakment-component-button");
    expect(markdown).toContain(
      'description: "Read-only guidance for the Frakment button component."'
    );
    expect(markdown).toContain(
      `Read the component documentation at ${publicSiteOrigin}/docs/components/button.`
    );
    expect(markdown).not.toContain("localhost");
    expect(markdown).toContain("view_component");
  });

  it("uses public URLs in the site skill", () => {
    expect(siteAgentSkillMd).toContain(`- Base URL: ${publicSiteOrigin}`);
    expect(siteAgentSkillMd).not.toContain("localhost");
  });

  it("rejects component names that could alter the skill URI", () => {
    expect(() => componentSkillMarkdown("../button")).toThrow(
      "Invalid component name"
    );
    expect(isValidComponentName("button")).toBe(true);
    expect(isValidComponentName("x".repeat(64))).toBe(false);
  });
});
