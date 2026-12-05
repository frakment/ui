import { createHash } from "node:crypto";

import { publicUrl } from "@/config/base-path";
import { ROUTES } from "@/config/routes";
import { publicSiteOrigin, SITE } from "@/config/site";

const siteOrigin = new URL(publicSiteOrigin).origin;
const siteBase = publicUrl("/", siteOrigin).replace(/\/$/u, "");

export const siteAgentSkillMd = `# ${SITE.NAME}

## Summary

Help users discover and install components from Frakment, a registry for React applications.

## What Frakment is

Frakment provides editable component source for React 19 and Tailwind CSS v4 projects.

## Registry

- Base URL: ${siteBase}
- Web component index: ${publicUrl(ROUTES.REGISTRY, siteOrigin)}
- Web component JSON: ${publicUrl("/r/{name}.json", siteOrigin)}
- Docs: ${publicUrl(ROUTES.DOCS, siteOrigin)}

The CLI requires Node.js 22.22.2 or newer.

## Install components

\`\`\`bash
npx frakment@latest init
npx frakment@latest add button
\`\`\`

The CLI resolves registry dependencies and installs the required npm packages automatically.

This skill uses standard Markdown, HTTPS endpoints, and CLI commands. Automatic skill discovery depends on the AI client.

This skill does not grant network, terminal, or project-write permissions.

## MCP

The MCP server exposes registry search, component source, compositions, and CLI install commands.

\`\`\`
npx -y @frakment/mcp
\`\`\`

The MCP server returns commands for the agent to use and does not write files or execute them.

Available tools: \`list_components\`, \`view_component\`, \`search_components\`, \`get_install_command\`, \`list_scenarios\`, and \`compose\`.

## Skills

- Site skill: ${publicUrl(ROUTES.agentSkillsSiteSkill, siteOrigin)}
- \`frakment-usage\`: ${publicUrl("/skills/frakment-usage/SKILL.md", siteOrigin)}
`;

export const siteAgentSkillDigest = (): string => {
  const hex = createHash("sha256")
    .update(siteAgentSkillMd, "utf-8")
    .digest("hex");
  return `sha256:${hex}`;
};
