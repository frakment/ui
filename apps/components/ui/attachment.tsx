"use client";

import type { VariantProps } from "class-variance-authority";
import { cva } from "class-variance-authority";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Shimmer } from "@/components/ui/shimmer";
import { installFrakmentComponentStyles } from "@/lib/motion";
import { cn } from "@/lib/utils";

const scrollFadeStyles = [
  `@property --scroll-fade-size {
    syntax: "<length-percentage>";
    inherits: false;
    initial-value: 24px;
  }`,
  `@property --scroll-fade-r {
    syntax: "<length-percentage>";
    inherits: false;
    initial-value: 0px;
  }`,
  `@keyframes frakment-scroll-fade-r {
    0% {
      --scroll-fade-r: var(--scroll-fade-size);
    }
    100% {
      --scroll-fade-r: 0px;
    }
  }`,
];

const scrollFadeEnd =
  "[--scroll-fade-size:24px] [--scroll-fade-r:var(--scroll-fade-size)] [-webkit-mask-image:linear-gradient(to_right,black_0,black_calc(100%_-_var(--scroll-fade-r)),transparent_100%)] [mask-image:linear-gradient(to_right,black_0,black_calc(100%_-_var(--scroll-fade-r)),transparent_100%)] supports-[animation-timeline:scroll()]:[animation:frakment-scroll-fade-r_linear_both] supports-[animation-timeline:scroll()]:[animation-timeline:scroll(self_inline)]";

const scrollFadeNone =
  "[--scroll-fade-t:0px] [--scroll-fade-b:0px] [--scroll-fade-l:0px] [--scroll-fade-r:0px] [-webkit-mask-image:none] [mask-image:none] supports-[animation-timeline:scroll()]:[animation:none]";

const attachmentVariants = cva(
  "group/attachment bg-card text-card-foreground focus-within:ring-ring/50 has-[>a,>button]:hover:bg-muted/50 data-[state=error]:border-destructive/30 relative flex w-fit max-w-full min-w-0 shrink-0 flex-wrap rounded-xl border transition-colors focus-within:ring-1 data-[state=idle]:border-dashed",
  {
    variants: {
      orientation: {
        horizontal: "min-w-40 items-center",
        vertical: "w-24 flex-col has-data-[slot=attachment-content]:w-30",
      },
      size: {
        default:
          "gap-2 text-sm has-data-[slot=attachment-content]:px-2.5 has-data-[slot=attachment-content]:py-2 has-data-[slot=attachment-media]:p-2",
        sm: "gap-2.5 text-xs has-data-[slot=attachment-content]:px-2 has-data-[slot=attachment-content]:py-1.5 has-data-[slot=attachment-media]:p-1.5",
        xs: "gap-1.5 rounded-lg text-xs has-data-[slot=attachment-content]:px-1.5 has-data-[slot=attachment-content]:py-1 has-data-[slot=attachment-media]:p-1",
      },
    },
  }
);

const AttachmentContext = React.createContext<{
  state?: "idle" | "uploading" | "processing" | "error" | "done";
}>({});

function Attachment({
  className,
  state = "done",
  size = "default",
  orientation = "horizontal",
  ...props
}: React.ComponentProps<"div"> &
  VariantProps<typeof attachmentVariants> & {
    state?: "idle" | "uploading" | "processing" | "error" | "done";
  }) {
  return (
    <AttachmentContext.Provider value={{ state }}>
      <div
        className={cn(attachmentVariants({ orientation, size }), className)}
        data-orientation={orientation}
        data-size={size}
        data-slot="attachment"
        data-state={state}
        {...props}
      />
    </AttachmentContext.Provider>
  );
}

const attachmentMediaVariants = cva(
  "bg-muted text-foreground group-data-[state=error]/attachment:bg-destructive/10 group-data-[state=error]/attachment:text-destructive relative flex aspect-square w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg group-data-[orientation=vertical]/attachment:w-full group-data-[size=sm]/attachment:w-8 group-data-[size=xs]/attachment:w-7 group-data-[size=xs]/attachment:rounded-md group-data-[orientation=vertical]/attachment:*:data-[slot=spinner]:size-6! [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 group-data-[orientation=vertical]/attachment:[&_svg:not([class*='size-'])]:size-6 group-data-[size=xs]/attachment:[&_svg:not([class*='size-'])]:size-3.5",
  {
    defaultVariants: {
      variant: "icon",
    },
    variants: {
      variant: {
        icon: "",
        image:
          "opacity-60 group-data-[state=done]/attachment:opacity-100 group-data-[state=idle]/attachment:opacity-100 *:[img]:aspect-square *:[img]:w-full *:[img]:object-cover",
      },
    },
  }
);

function AttachmentMedia({
  className,
  variant = "icon",
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof attachmentMediaVariants>) {
  return (
    <div
      className={cn(attachmentMediaVariants({ variant }), className)}
      data-slot="attachment-media"
      data-variant={variant}
      {...props}
    />
  );
}

function AttachmentContent({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "max-w-full min-w-0 flex-1 text-sm leading-tight group-data-[orientation=vertical]/attachment:px-1",
        className
      )}
      data-slot="attachment-content"
      {...props}
    />
  );
}

function AttachmentTitle({
  className,
  children,
  ...props
}: React.ComponentProps<"span">) {
  const { state } = React.useContext(AttachmentContext);
  const shimmering = state === "processing" || state === "uploading";
  const content = shimmering ? <Shimmer>{children}</Shimmer> : children;
  return (
    <span
      className={cn("block max-w-full min-w-0 truncate font-medium", className)}
      data-slot="attachment-title"
      {...props}
    >
      {content}
    </span>
  );
}

function AttachmentDescription({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      className={cn(
        "text-muted-foreground group-data-[state=error]/attachment:text-destructive/80 mt-0.5 block min-w-0 truncate text-xs",
        "max-w-full",
        className
      )}
      data-slot="attachment-description"
      {...props}
    />
  );
}

function AttachmentActions({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "relative z-20 flex shrink-0 items-center group-data-[orientation=vertical]/attachment:absolute group-data-[orientation=vertical]/attachment:top-3 group-data-[orientation=vertical]/attachment:right-3 group-data-[orientation=vertical]/attachment:gap-1",
        className
      )}
      data-slot="attachment-actions"
      {...props}
    />
  );
}

function AttachmentAction({
  className,
  variant,
  size = "icon-xs",
  ...props
}: React.ComponentProps<typeof Button>) {
  return (
    <Button
      className={cn(className)}
      data-slot="attachment-action"
      size={size}
      variant={variant ?? "ghost"}
      {...props}
    />
  );
}

function AttachmentTrigger({
  className,
  as,
  ref,
  type,
  ...props
}: React.ComponentProps<"button"> & {
  as?: React.ElementType;
  ref?: React.Ref<HTMLButtonElement>;
}) {
  const Comp = as ?? "button";

  return (
    <Comp
      className={cn("absolute inset-0 z-10 outline-none", className)}
      data-slot="attachment-trigger"
      ref={ref}
      type={as ? undefined : (type ?? "button")}
      {...props}
    />
  );
}

function AttachmentGroup({ className, ...props }: React.ComponentProps<"div">) {
  React.useInsertionEffect(() => {
    installFrakmentComponentStyles(
      "frakment-scroll-fade-attachment",
      scrollFadeStyles
    );
  }, [scrollFadeStyles]);

  const classNames = className?.split(/\s+/u) ?? [];
  const fadeClassName = classNames.includes("scroll-fade-none")
    ? scrollFadeNone
    : classNames.includes("scroll-fade-e")
      ? scrollFadeEnd
      : undefined;
  const customClassName = classNames
    .filter((name) => name !== "scroll-fade-e" && name !== "scroll-fade-none")
    .join(" ");

  return (
    <div
      className={cn(
        "flex min-w-0 snap-x snap-mandatory scroll-px-1 [scrollbar-width:none] gap-3 overflow-x-auto overscroll-x-contain py-1 *:data-[slot=attachment]:flex-none *:data-[slot=attachment]:snap-start [&::-webkit-scrollbar]:hidden",
        fadeClassName,
        customClassName
      )}
      data-slot="attachment-group"
      {...props}
    />
  );
}

export {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentGroup,
  AttachmentMedia,
  AttachmentTitle,
  AttachmentTrigger,
};
