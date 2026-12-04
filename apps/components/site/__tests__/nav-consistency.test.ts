import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Root as PageTreeRoot } from "fumadocs-core/page-tree";
import { describe, expect, it } from "vitest";
import { ROUTES } from "@/config/routes";
import { buildNavGroups } from "@/lib/docs";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const consumers = [
  "components/docs/docs-sidebar.tsx",
  "components/site/mobile-nav.tsx",
  "components/site/command-menu.tsx",
];
describe("nav consistency", () => {
  it.each(consumers)("%s imports buildNavGroups", (f) => {
    expect(read(f)).toMatch(
      /import\s*\{[^}]*\bbuildNavGroups\b[^}]*\}\s*from\s*["']@\/lib\/docs["']/u
    );
  });
  it.each(consumers)("%s no local buildNavGroups", (f) => {
    expect(read(f)).not.toMatch(/(?:const|function)\s+buildNavGroups\b/u);
  });
  it("exported only from lib/docs.ts", () => {
    expect(read("lib/docs.ts")).toMatch(
      /export\s+(?:function|const)\s+buildNavGroups\b/u
    );
  });
  it("groups advanced and library pages with related sections", () => {
    const tree: PageTreeRoot = {
      name: "Docs",
      children: [
        {
          type: "folder",
          name: "Advanced",
          $id: "advanced",
          children: [
            {
              type: "page",
              name: "JavaScript",
              url: ROUTES.docsAdvancedJavascript,
            },
            {
              type: "page",
              name: "Tailwind CSS v4",
              url: ROUTES.docsAdvancedTailwindV4,
            },
          ],
        },
        {
          type: "folder",
          name: "Libraries",
          $id: "libraries",
          children: [
            {
              type: "page",
              name: "CLI Reference",
              url: ROUTES.docsLibrariesCli,
            },
          ],
        },
      ],
    };
    const groups = buildNavGroups(tree);
    const groupLabels = groups.map((group) => group.label);
    const itemsFor = (label: string) =>
      groups
        .find((group) => group.label === label)
        ?.items.map((item) => item.href) ?? [];

    expect(groupLabels).not.toContain("Advanced");
    expect(groupLabels).not.toContain("Libraries");
    expect(itemsFor("Guides")).toEqual(
      expect.arrayContaining([
        ROUTES.docsAdvancedJavascript,
        ROUTES.docsAdvancedTailwindV4,
      ])
    );
    expect(itemsFor("Get Started")).toContain(ROUTES.docsLibrariesCli);
  });
});
