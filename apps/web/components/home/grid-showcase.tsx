"use client";

import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useLayoutEffect, useState } from "react";
import { ComponentPreviewTabs } from "@/components/docs/component-preview-tabs";
import { CollapsibleWrapper } from "@/components/home/collapsible-wrapper";
import { AccordionCard } from "@/examples/accordion-card";
import { AttachmentImage } from "@/examples/attachment-image";
import { AvatarDemo } from "@/examples/avatar-demo";
import { BadgeDemo } from "@/examples/badge-demo";
import { ButtonDemo } from "@/examples/button-demo";
import { CardImage } from "@/examples/card-image";
import { InputOTPDemo } from "@/examples/input-otp-demo";
import { PaginationDemo } from "@/examples/pagination-demo";
import { RadioGroupDemo } from "@/examples/radio-group-demo";
import { ToggleGroupDemo } from "@/examples/toggle-group-demo";
import { cn } from "@/lib/utils";

type PreviewCategory = "components" | "composites" | "ai-elements";

interface ShowcaseItem {
  category: PreviewCategory;
  component: React.ReactNode;
  description: string;
  id: string;
  scale?: string;
  title: string;
}

function getDocsUrl(category: PreviewCategory, id: string): string {
  if (category === "components") {
    return `/docs/components/web/${id}`;
  }
  if (category === "composites") {
    return `/docs/composites/${id.replace("-brand", "")}`;
  }
  if (category === "ai-elements") {
    return `/docs/ai-elements/${id.replace("-demo", "")}`;
  }
  return "/docs/components";
}

const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

const items: ShowcaseItem[] = [
  {
    id: "avatar",
    category: "components",
    title: "Avatar",
    description:
      "A circular user image with fallback, badge, and stacking group.",
    scale: "scale-100",
    component: <AvatarDemo />,
  },
  {
    id: "attachment",
    category: "ai-elements",
    title: "Attachment",
    description: "File attachment preview with icon and metadata.",
    scale: "scale-55",
    component: <AttachmentImage />,
  },
  {
    id: "accordion",
    category: "components",
    title: "Accordion",
    description:
      "A vertically stacked set of interactive headings that each reveal a section of content",
    scale: "scale-55",
    component: <AccordionCard />,
  },
  {
    id: "badge",
    category: "components",
    title: "Badge",
    description: "Displays a badge or a component that looks like a badge",
    scale: "scale-100",
    component: <BadgeDemo />,
  },
  {
    id: "button",
    category: "components",
    title: "Button",
    description: "A button component with multiple variants and sizes",
    scale: "scale-100",
    component: <ButtonDemo />,
  },
  {
    id: "card",
    category: "components",
    title: "Card",
    description: "A card component with a header, body, and footer",
    scale: "scale-55",
    component: <CardImage />,
  },
  {
    id: "input-otp",
    category: "components",
    title: "Input OTP",
    description: "A form input for entering a one-time password",
    scale: "scale-100",
    component: <InputOTPDemo />,
  },
  {
    id: "pagination",
    category: "components",
    title: "Pagination",
    description: "A component for navigating through pages of content",
    scale: "scale-90",
    component: <PaginationDemo />,
  },
  {
    id: "radio-group",
    category: "components",
    title: "Radio Group",
    description: "A group of radio buttons with a common container",
    scale: "scale-100",
    component: <RadioGroupDemo />,
  },
  {
    id: "toggle-group",
    category: "components",
    title: "Toggle Group",
    description: "A group of toggle buttons with a common container",
    scale: "scale-100",
    component: <ToggleGroupDemo />,
  },
];

export default function GridShowcase() {
  const [isOpened, setIsOpened] = useState(false);
  const [limit, setLimit] = useState(9);

  useIsomorphicLayoutEffect(() => {
    const lg = window.matchMedia("(min-width: 1024px)");

    const update = () => {
      setLimit(lg.matches ? 9 : 4);
    };

    update();
    lg.addEventListener("change", update);
    return () => lg.removeEventListener("change", update);
  }, []);

  const hasHidden = items.length > limit;

  return (
    <section
      className={cn(
        "container mb-30 flex w-full flex-col items-center justify-center transition-[gap] duration-500 ease-in-out lg:mb-40",
        isOpened ? "gap-6" : "gap-2"
      )}
    >
      <CollapsibleWrapper
        hasMore={hasHidden}
        isOpened={isOpened}
        onOpenChange={setIsOpened}
      >
        <div className="grid w-full grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item, index) => (
            <div
              className={cn(
                "group border-muted hover:border-foreground/30 relative flex w-full overflow-hidden rounded-2xl border p-0.75 transition-all duration-500",
                !isOpened && index >= 4 && "hidden",
                !isOpened && index >= 4 && index < 9 && "lg:flex"
              )}
              data-collapse-item
              key={`${item.category}-${item.id}`}
            >
              <div className="bg-card border-border flex w-full flex-col overflow-hidden rounded-xl border p-1">
                <div className="flex w-full min-w-0 items-center justify-start gap-4 overflow-hidden px-1 pt-1 pb-2 whitespace-nowrap">
                  <h3 className="text-foreground shrink-0 text-sm font-normal">
                    <Link
                      className="after:absolute after:inset-0 after:z-10"
                      href={getDocsUrl(item.category, item.id)}
                    >
                      {item.title}
                    </Link>
                  </h3>
                  <p className="text-muted-foreground truncate text-sm leading-tight font-light">
                    {item.description}
                  </p>
                  <ArrowUpRight
                    className="text-muted-foreground ml-auto size-4 shrink-0 -translate-x-1 translate-y-1 opacity-0 transition-all duration-300 ease-out group-hover:translate-x-0 group-hover:translate-y-0 group-hover:opacity-100"
                    strokeWidth={1.5}
                  />
                </div>
                <div className="pointer-events-none flex h-60 w-full items-center justify-center overflow-hidden rounded-lg bg-(--site-canvas) px-4 select-none lg:h-70">
                  <div
                    className={cn(
                      "flex w-max origin-center justify-center transition-transform",
                      item.scale
                    )}
                  >
                    <ComponentPreviewTabs
                      align="center"
                      className="m-0 h-fit w-full rounded-none border-0"
                      component={item.component}
                      hideCode
                      source={null}
                    />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </CollapsibleWrapper>

      <p className="text-muted-foreground max-w-140 text-center text-sm leading-tight text-pretty lg:text-base">
        Looking for something specific? Browse all&nbsp;
        <Link
          className="text-foreground hover:underline"
          href="/docs/components"
        >
          components
        </Link>
        &nbsp;and blocks.
      </p>
    </section>
  );
}
