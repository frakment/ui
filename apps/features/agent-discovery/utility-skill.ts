import { publicUrl } from "@/config/base-path";
import { ROUTES } from "@/config/routes";
import { publicSiteOrigin } from "@/config/site";

const utilitySkillNames = ["scroll-fade"] as const;

export type UtilitySkillName = (typeof utilitySkillNames)[number];

export function isValidUtilitySkillName(
  name: string
): name is UtilitySkillName {
  return utilitySkillNames.some((utilityName) => utilityName === name);
}

export function utilitySkillMarkdown(name: string): string {
  if (!isValidUtilitySkillName(name)) {
    throw new Error("Invalid utility name for agent skill");
  }

  const siteOrigin = new URL(publicSiteOrigin).origin;
  const docsUrl = publicUrl(`${ROUTES.docsUtilities}/${name}`, siteOrigin);

  return `---
name: frakment-utility-${name}
description: "Read-only guidance for using the Frakment ${name} behavior."
---

# Frakment ${name}

Use this skill when adding or changing scroll fade behavior in a Frakment React project.

Read the documentation at ${docsUrl} before proposing code.

Scroll fade is integrated into selected components; it is not a standalone utility class or registry component.

- Use \`AttachmentGroup\` from the \`attachment\` component with the exact \`scroll-fade-e\` class to fade its right edge, or \`scroll-fade-none\` to disable the mask.
- \`CodeBlockContent\` from \`code-block\` applies horizontal edge fades automatically and adds vertical fades when its \`wrap\` prop is enabled.
- Do not invent standalone classes such as \`scroll-fade-x\`, \`scroll-fade-t\`, or \`scroll-fade-b\` for application code.
- The fade is decorative and does not report overflow or provide scroll controls; preserve accessible ways to discover and navigate overflowing content.
- Browsers without scroll-driven animation support retain a static edge fade.

Inspect the \`attachment\` or \`code-block\` source with the MCP \`view_component\` tool before proposing component-specific changes, and keep examples consistent with the documented API.

The MCP server does not run tests or modify project files. Do not claim an example was tested unless an authorized host tool actually ran the project's tests.

This skill provides instructions only and does not grant filesystem or terminal permissions.
`;
}
