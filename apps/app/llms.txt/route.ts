import { llms } from "fumadocs-core/source";

import { publicUrl } from "@/config/base-path";
import { ROUTES } from "@/config/routes";
import { SITE } from "@/config/site";
import { requestOrigin } from "@/features/agent-discovery/request-origin";
import { source } from "@/lib/source";

export const revalidate = false;

const documentationIndex = (origin: string) =>
  llms(source)
    .index()
    .replace(/^#\s+(.+)$/mu, "## $1")
    .replaceAll(
      /\]\((\/docs(?:\/[^)#\s]+)?)(#[^)]+)?\)/gu,
      (_, pathname, hash = "") =>
        `](${publicUrl(`${pathname}.md`, origin)}${hash})`
    )
    .trim();

const docsIndex = (origin: string) => `# ${SITE.NAME}

> ${SITE.DESCRIPTION.LONG} Use this index to discover the available documentation pages, markdown mirrors, and registry resources before browsing.

${documentationIndex(origin)}

## Machine-readable Resources

- [Full documentation](${publicUrl(ROUTES.llmsFull, origin)}): All documentation pages in a single markdown file.
- [Homepage markdown](${publicUrl(`${ROUTES.llmsMd}/content.md`, origin)}): Homepage content in markdown.
- [OpenAPI description](${publicUrl(ROUTES.OPENAPI, origin)}): OpenAPI 3.1 spec for the Frakment registry.
- [API catalog](${publicUrl(ROUTES.apiCatalog, origin)}): RFC 9727 API catalog for the Frakment registry.
- [Agent skill](${publicUrl(ROUTES.agentSkillsSiteSkill, origin)}): Site-wide agent skill with usage instructions.
- [Frakment MCP server documentation](${publicUrl(ROUTES.MCP, origin)}): Documentation for the Frakment MCP server.
`;

export const GET = (request: Request) =>
  new Response(docsIndex(requestOrigin(request)), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
