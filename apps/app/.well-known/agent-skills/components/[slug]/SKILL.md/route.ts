import {
  componentSkillMarkdown,
  isValidComponentName,
} from "@/features/agent-discovery/component-skill";
import { getRegistrySource } from "@/lib/registry";

export const GET = async (
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) => {
  const { slug } = await params;
  if (!isValidComponentName(slug)) {
    return new Response("Component not found", { status: 404 });
  }

  const source = await getRegistrySource(slug);
  if (!source) {
    return new Response("Component not found", { status: 404 });
  }

  return new Response(componentSkillMarkdown(slug), {
    headers: {
      "Cache-Control": "public, max-age=3600",
      "Content-Type": "text/markdown; charset=utf-8",
    },
  });
};
