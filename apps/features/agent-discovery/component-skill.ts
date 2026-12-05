import { publicUrl } from "@/config/base-path";
import { ROUTES } from "@/config/routes";
import { publicSiteOrigin } from "@/config/site";

const componentNamePattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;

export function isValidComponentName(name: string): boolean {
  return (
    componentNamePattern.test(name) && `frakment-component-${name}`.length <= 64
  );
}

export function componentSkillMarkdown(name: string): string {
  if (!isValidComponentName(name)) {
    throw new Error("Invalid component name for agent skill");
  }

  const skillName = `frakment-component-${name}`;
  const description = `Read-only guidance for the Frakment ${name} component.`;
  const siteOrigin = new URL(publicSiteOrigin).origin;
  return `---
name: ${skillName}
description: ${JSON.stringify(description)}
---

# Frakment ${name} component

Use this skill when working with the \`${name}\` component.

Read the component documentation at ${publicUrl(`${ROUTES.docsComponents}/${name}`, siteOrigin)}.

Inspect the source with the MCP \`view_component\` tool before proposing code, and keep examples and variants consistent with the documented API.

The MCP server does not run tests or modify project files. Do not claim an example was tested unless an authorized host tool actually ran the project's tests.

This skill provides instructions only and does not grant filesystem or terminal permissions.
`;
}
