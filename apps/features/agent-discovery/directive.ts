import { withBasePath } from "@/config/base-path";
import { ROUTES } from "@/config/routes";

export const agentDocsDirectiveText =
  `For the complete documentation index, see ${withBasePath(ROUTES.LLMS)}. Markdown variants are available by appending .md to any URL or sending an Accept: text/markdown header. An agent skill is available at ${withBasePath(ROUTES.agentSkillsSiteSkill)}.` as const;

export const agentDocsDirectiveMarkdown =
  `> For the complete documentation index, see [llms.txt](${withBasePath(ROUTES.LLMS)}). Markdown variants are available by appending \`.md\` to any URL or sending an \`Accept: text/markdown\` header. An agent skill is available at [${withBasePath(ROUTES.agentSkillsSiteSkill)}](${withBasePath(ROUTES.agentSkillsSiteSkill)}).` as const;
