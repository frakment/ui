import {
  isValidUtilitySkillName,
  utilitySkillMarkdown,
} from "@/features/agent-discovery/utility-skill";

export const GET = async (
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) => {
  const { slug } = await params;
  if (!isValidUtilitySkillName(slug)) {
    return new Response("Utility skill not found", { status: 404 });
  }

  return new Response(utilitySkillMarkdown(slug), {
    headers: {
      "Cache-Control": "public, max-age=3600",
      "Content-Type": "text/markdown; charset=utf-8",
    },
  });
};
