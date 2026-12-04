import { ComponentSource } from "@/components/docs/component-source";
import { componentSkillMarkdown } from "@/features/agent-discovery/component-skill";
import { getRegistrySource } from "@/lib/registry";

export async function ComponentAgentSkill({ name }: { name: string }) {
  const source = await getRegistrySource(name);
  if (!source) {
    return null;
  }

  return (
    <ComponentSource
      className="my-4"
      collapsible={false}
      content={componentSkillMarkdown(name)}
      language="md"
      title={`${name}/SKILL.md`}
    />
  );
}
