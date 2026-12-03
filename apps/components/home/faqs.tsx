"use client";

import Link from "next/link";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Card, CardContent } from "@/components/ui/card";

const items = [
  {
    content:
      "A library lives in node_modules and updates when you bump a version. Frakment copies source files into your project. You own them, edit them, and upgrade by re-running npx frakment add.",
    trigger: "How is Frakment different from a component library?",
    value: "first",
  },

  {
    content:
      "Yes. Installation guides cover Next.js, Vite, Astro, Remix, React Router, TanStack Router, Laravel, and Gatsby. Manual setup works for any React 19 + Tailwind v4 project.",
    trigger: "Does it work outside Next.js?",
    value: "second",
  },
  {
    content:
      "Re-run npx frakment add <name> --overwrite. The CLI replaces the file. Keep local edits in a diff before overwriting if you customized it.",
    trigger: "How do I update a component after installing it?",
    value: "third",
  },
  {
    content:
      "Edit the copied file directly. Frakment does not read from node_modules at runtime. Local edits survive until the next --overwrite.",
    trigger: "Where do I customize a single component?",
    value: "fourth",
  },
  {
    content:
      "A primitive is one file with one concern (button, input). A composition wires primitives into a tutorial (chat, terminal, plan). Only primitives install via CLI. Compositions are recipes you follow.",
    trigger: "What is the difference between a primitive and a composition?",
    value: "fifth",
  },
  {
    content:
      "Yes. The MCP server lets agents discover components, inspect source, compose scenarios, and retrieve CLI commands. It does not execute commands or write files into your project.",
    trigger: "Does Frakment work with agents?",
    value: "sixth",
  },
  {
    content:
      "No. The interactive AI previews use scripted conversations, while your app connects the components to its own model and transport.",
    trigger: "Do AI demos require a model?",
    value: "seventh",
  },
];

export default function FAQs() {
  return (
    <section className="text-foreground container mb-30 grid w-full gap-8 lg:mb-40 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-12">
      <div className="flex flex-col justify-between gap-8 lg:pr-4">
        <div className="flex flex-col items-start gap-4">
          <h2 className="text-foreground text-3xl font-medium text-balance sm:text-4xl lg:text-5xl">
            Frequently asked questions
          </h2>
          <p className="text-muted-foreground max-w-140 text-sm leading-relaxed text-pretty lg:text-base">
            Find practical answers about how Frakment fits into your React
            workflow, from installing and customizing components to updating
            them as your project grows.
          </p>
        </div>

        <div className="border-border border-t pt-5">
          <p className="text-muted-foreground mb-3 max-w-100 text-sm leading-relaxed text-pretty lg:text-base">
            Need more detail about setup, theming, or tooling? Find step-by-step
            guidance in the full FAQ.
          </p>
          <Link
            className="text-foreground inline-flex items-center text-sm font-medium underline-offset-4 hover:underline lg:text-base"
            href="/docs/resources/faq"
          >
            Browse all FAQs
          </Link>
        </div>
      </div>

      <div className="flex w-full items-center justify-center">
        <Card className="bg-muted w-full p-0">
          <CardContent className="p-1.5">
            <Accordion
              className="w-full"
              collapsible
              defaultValue="first"
              type="single"
            >
              {items.map((item) => (
                <AccordionItem
                  className="bg-card mb-1 rounded-md border-none px-4 last:mb-0"
                  key={item.value}
                  value={item.value}
                >
                  <AccordionTrigger className="hover:no-underline">
                    {item.trigger}
                  </AccordionTrigger>
                  <AccordionContent>{item.content}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
