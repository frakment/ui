"use client";

import { ChevronDownIcon } from "lucide-react";
import { useFeedback } from "@/hooks/use-feedback";
import { cn } from "@/lib/utils";

const HtmlSelect = ({
  className,
  size = "default",
  onChange,
  ...props
}: Omit<React.ComponentProps<"select">, "size"> & {
  size?: "sm" | "default";
}) => {
  const playSelect = useFeedback({ sound: "select" });

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    playSelect();
    onChange?.(e);
  };

  return (
    <div
      className="group/html-select relative w-fit"
      data-size={size}
      data-slot="html-select-wrapper"
    >
      <select
        className={cn(
          "border-input selection:bg-primary selection:text-primary-foreground placeholder:text-muted-foreground dark:bg-input/30 dark:hover:bg-input/50 h-9 w-full min-w-0 appearance-none rounded-md border bg-transparent px-3 py-2 pr-9 text-sm shadow-xs transition-[color,box-shadow] outline-none disabled:pointer-events-none disabled:cursor-not-allowed",
          "data-[size=sm]:h-8 data-[size=sm]:rounded-sm data-[size=sm]:px-2.5 data-[size=sm]:py-1 data-[size=sm]:pr-7 data-[size=sm]:text-xs",
          "focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]",
          "aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40",
          className
        )}
        data-size={size}
        data-slot="html-select"
        onChange={handleChange}
        {...props}
      />
      <ChevronDownIcon
        aria-hidden="true"
        className="text-muted-foreground pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 opacity-50 select-none group-data-[size=sm]/html-select:right-2.5 group-data-[size=sm]/html-select:size-3.5"
        data-slot="html-select-icon"
      />
    </div>
  );
};

const HtmlSelectOption = ({
  className,
  ...props
}: React.ComponentProps<"option">) => (
  <option
    className={cn("bg-[Canvas] text-[CanvasText]", className)}
    data-slot="html-select-option"
    {...props}
  />
);

const HtmlSelectOptGroup = ({
  className,
  ...props
}: React.ComponentProps<"optgroup">) => (
  <optgroup
    className={cn("bg-[Canvas] text-[CanvasText]", className)}
    data-slot="html-select-optgroup"
    {...props}
  />
);

export { HtmlSelect, HtmlSelectOptGroup, HtmlSelectOption };
