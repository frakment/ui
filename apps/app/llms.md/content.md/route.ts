import { publicUrl } from "@/config/base-path";
import { ROUTES } from "@/config/routes";
import { SITE } from "@/config/site";
import { agentDocsDirectiveMarkdown } from "@/features/agent-discovery/directive";
import { requestOrigin } from "@/features/agent-discovery/request-origin";
import { markdownResponse } from "@/lib/api";

export const revalidate = false;

const homepageMarkdown = (origin: string): string => `# ${SITE.NAME}

${SITE.DESCRIPTION.LONG}

${agentDocsDirectiveMarkdown}

## Quick links

- [Get started](${publicUrl(`${ROUTES.docsInstallation}.md`, origin)})
- [Browse components](${publicUrl(`${ROUTES.docsComponents}.md`, origin)})
- [Documentation](${publicUrl(`${ROUTES.DOCS}.md`, origin)})
- [LLM index (llms.txt)](${publicUrl(ROUTES.LLMS, origin)})
- [API catalog](${publicUrl(ROUTES.apiCatalog, origin)})
- [OpenAPI description](${publicUrl(ROUTES.OPENAPI, origin)})
- [Agent skills index](${publicUrl(ROUTES.agentSkillsIndex, origin)})
`;

export const GET = (request: Request) =>
  markdownResponse(homepageMarkdown(requestOrigin(request)), true);

export const HEAD = (request: Request) =>
  markdownResponse(homepageMarkdown(requestOrigin(request)), false);
