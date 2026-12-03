"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";

const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

export const CollapsibleWrapper = ({
  className,
  children,
  isOpened,
  onOpenChange,
  hasMore,
  navTriggerClassName,
  ...props
}: React.ComponentProps<typeof Collapsible> & {
  navTriggerClassName?: string;
  isOpened?: boolean;
  onOpenChange?: (open: boolean) => void;
  hasMore?: boolean;
}) => {
  const contentRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | undefined>();

  useIsomorphicLayoutEffect(() => {
    const el = contentRef.current;
    if (!el) {
      return;
    }

    const measure = () => {
      setHeight(el.scrollHeight);
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isOpened]);

  return (
    <Collapsible
      className={cn("group/collapsible relative w-full", className)}
      onOpenChange={(open) => {
        if (isOpened && !open) {
          return;
        }
        onOpenChange?.(open);
      }}
      open={isOpened}
      {...props}
    >
      <div
        className="relative overflow-hidden transition-[max-height] duration-500 ease-in-out motion-reduce:transition-none"
        style={{ maxHeight: height === undefined ? undefined : `${height}px` }}
      >
        <div ref={contentRef}>{children}</div>

        {hasMore && (
          <div
            className={cn(
              "pointer-events-none absolute inset-x-0 bottom-0 z-10 flex h-40 items-end justify-center pb-4 transition-opacity duration-500 ease-in-out motion-reduce:transition-none",
              isOpened ? "opacity-0" : "opacity-100",
              navTriggerClassName
            )}
          >
            <div
              aria-hidden
              className="absolute inset-0"
              style={{
                background:
                  "linear-gradient(to top, var(--site-canvas) 0%, color-mix(in srgb, var(--site-canvas) 80%, transparent) 40%, transparent 100%)",
              }}
            />
            <CollapsibleTrigger
              as={Button}
              className={cn(
                "bg-card hover:bg-muted relative rounded-full duration-500",
                isOpened ? "pointer-events-none" : "pointer-events-auto"
              )}
              disabled={isOpened}
              size="sm"
              variant="outline"
            >
              Show More
            </CollapsibleTrigger>
          </div>
        )}
      </div>
    </Collapsible>
  );
};
