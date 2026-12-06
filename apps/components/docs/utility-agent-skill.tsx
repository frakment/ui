import { ComponentSource } from "@/components/docs/component-source";
import type { UtilitySkillName } from "@/features/agent-discovery/utility-skill";
import { utilitySkillMarkdown } from "@/features/agent-discovery/utility-skill";

export function UtilityAgentSkill({ name }: { name: UtilitySkillName }) {
  return (
    <ComponentSource
      className="my-4"
      collapsible={false}
      content={utilitySkillMarkdown(name)}
      language="md"
      title={`${name}/SKILL.md`}
    />
  );
}
