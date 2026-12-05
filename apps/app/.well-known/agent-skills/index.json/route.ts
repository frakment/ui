import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";

import { publicUrl } from "@/config/base-path";
import { ROUTES } from "@/config/routes";
import { requestOrigin } from "@/features/agent-discovery/request-origin";
import { siteAgentSkillDigest } from "@/features/agent-discovery/site-agent-skill";

async function fileDigest(source: string): Promise<string | null> {
  try {
    const content = await readFile(
      path.join(/*turbopackIgnore: true*/ process.cwd(), source),
      "utf-8"
    );
    const hex = createHash("sha256").update(content, "utf-8").digest("hex");
    return `sha256:${hex}`;
  } catch {
    return null;
  }
}

export const GET = async (request: Request) => {
  const origin = requestOrigin(request);

  const frakmentUsageDigest = await fileDigest(
    "public/skills/frakment-usage/SKILL.md"
  );

  return Response.json(
    {
      $schema: "https://schemas.agentskills.io/discovery/0.2.0/schema.json",
      skills: [
        {
          description:
            "Site-wide orientation for Frakment, a standalone registry of AI and chat primitives with no external registry dependency.",
          digest: siteAgentSkillDigest(),
          name: "frakment",
          type: "skill-md",
          url: publicUrl(ROUTES.agentSkillsSiteSkill, origin),
        },
        ...(frakmentUsageDigest
          ? [
              {
                description:
                  "Discover, fetch, search, and install Frakment components. Covers /r/index.json, per-component JSON, and the frakment CLI.",
                digest: frakmentUsageDigest,
                name: "frakment-usage",
                type: "skill-md",
                url: publicUrl("/skills/frakment-usage/SKILL.md", origin),
              },
            ]
          : []),
      ],
    },
    { headers: { "Cache-Control": "public, max-age=3600" } }
  );
};
