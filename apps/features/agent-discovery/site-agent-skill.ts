import { createHash } from "node:crypto";

import { ROUTES } from "@/config/routes";
import { publicSiteOrigin, SITE } from "@/config/site";

export const siteAgentSkillMd = `# ${SITE.NAME}

## Summary

Help users discover and install components from Frakment, a registry for React applications.

## What Frakment is

Frakment provides editable component source for React 19 and Tailwind CSS v4 projects.

## Registry

- Base URL: ${publicSiteOrigin}
- Web component index: ${publicSiteOrigin}/r/index.json
- Web component JSON: ${publicSiteOrigin}/r/{name}.json
- Docs: ${publicSiteOrigin}${ROUTES.DOCS}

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

- Site skill: ${publicSiteOrigin}/.well-known/agent-skills/site-skill.md
- \`frakment-usage\`: ${publicSiteOrigin}/skills/frakment-usage/SKILL.md
`;

export const siteAgentSkillDigest = (): string => {
  const hex = createHash("sha256")
    .update(siteAgentSkillMd, "utf-8")
    .digest("hex");
  return `sha256:${hex}`;
};
