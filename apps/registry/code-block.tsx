"use client";

import type { VariantProps } from "class-variance-authority";
import { cva } from "class-variance-authority";
import {
  CheckIcon,
  CopyIcon,
  FileCode2Icon,
  FileJsonIcon,
  FileTextIcon,
  TerminalIcon,
} from "lucide-react";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { installFrakmentComponentStyles } from "@/lib/motion";
import { cn } from "@/lib/utils";

const scrollFadeX =
  "[--scroll-fade-size:24px] [--scroll-fade-l:var(--scroll-fade-size)] [--scroll-fade-r:var(--scroll-fade-size)] [-webkit-mask-image:linear-gradient(to_right,transparent_0,black_var(--scroll-fade-l),black_calc(100%_-_var(--scroll-fade-r)),transparent_100%)] [mask-image:linear-gradient(to_right,transparent_0,black_var(--scroll-fade-l),black_calc(100%_-_var(--scroll-fade-r)),transparent_100%)] supports-[animation-timeline:scroll()]:[animation:frakment-scroll-fade-x_linear_both] supports-[animation-timeline:scroll()]:[animation-timeline:scroll(self_inline)]";

const scrollFadeStyles = [
  `@property --scroll-fade-size {
    syntax: "<length-percentage>";
    inherits: false;
    initial-value: 24px;
  }`,
  `@property --scroll-fade-t {
    syntax: "<length-percentage>";
    inherits: false;
    initial-value: 0px;
  }`,
  `@property --scroll-fade-b {
    syntax: "<length-percentage>";
    inherits: false;
    initial-value: 0px;
  }`,
  `@property --scroll-fade-l {
    syntax: "<length-percentage>";
    inherits: false;
    initial-value: 0px;
  }`,
  `@property --scroll-fade-r {
    syntax: "<length-percentage>";
    inherits: false;
    initial-value: 0px;
  }`,
  `@keyframes frakment-scroll-fade-x {
    0% {
      --scroll-fade-l: 0px;
      --scroll-fade-r: var(--scroll-fade-size);
    }
    100% {
      --scroll-fade-l: var(--scroll-fade-size);
      --scroll-fade-r: 0px;
    }
  }`,
  `@keyframes frakment-scroll-fade-y {
    0% {
      --scroll-fade-t: 0px;
      --scroll-fade-b: var(--scroll-fade-size);
    }
    100% {
      --scroll-fade-t: var(--scroll-fade-size);
      --scroll-fade-b: 0px;
    }
  }`,
];

const codeBlockVariants = cva(
  "group/code-block has-[>[data-slot=code-block-content]:focus-visible]:ring-ring/30 relative flex w-full min-w-0 flex-col overflow-hidden rounded-2xl text-sm has-[>[data-slot=code-block-content]:focus-visible]:ring-3 data-[size=sm]:rounded-xl data-[size=sm]:text-xs",
  {
    defaultVariants: {
      variant: "default",
    },
    variants: {
      variant: {
        default:
          "bg-muted text-foreground ring-foreground/5 [.dark_&]:ring-foreground/10 ring-1",
        destructive:
          "bg-destructive/5 text-destructive ring-destructive/15 [.dark_&]:bg-destructive/10 [.dark_&]:ring-destructive/20 ring-1",
      },
    },
  }
);

function CodeBlock({
  className,
  variant = "default",
  size = "default",
  ...props
}: React.ComponentProps<"div"> &
  VariantProps<typeof codeBlockVariants> & { size?: "default" | "sm" }) {
  return (
    <div
      className={cn(codeBlockVariants({ variant }), className)}
      data-size={size}
      data-slot="code-block"
      data-variant={variant}
      {...props}
    />
  );
}

function CodeBlockHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "text-muted-foreground group-data-[variant=destructive]/code-block:text-destructive flex min-w-0 shrink-0 items-center gap-2 px-4 pt-4 group-data-[size=sm]/code-block:px-3 group-data-[size=sm]/code-block:pt-3 *:has-[>[data-slot=code-block-title]]:min-w-0",
        className
      )}
      data-slot="code-block-header"
      {...props}
    />
  );
}

const iconMap: Record<string, typeof FileCode2Icon> = {
  bash: TerminalIcon,
  cjs: FileCode2Icon,
  css: FileCode2Icon,
  fish: TerminalIcon,
  go: FileCode2Icon,
  html: FileCode2Icon,
  js: FileCode2Icon,
  json: FileJsonIcon,
  jsonc: FileJsonIcon,
  jsx: FileCode2Icon,
  less: FileCode2Icon,
  md: FileTextIcon,
  mdx: FileTextIcon,
  mjs: FileCode2Icon,
  php: FileCode2Icon,
  py: FileCode2Icon,
  rb: FileCode2Icon,
  rs: FileCode2Icon,
  sass: FileCode2Icon,
  scss: FileCode2Icon,
  sh: TerminalIcon,
  toml: FileCode2Icon,
  ts: FileCode2Icon,
  tsx: FileCode2Icon,
  yaml: FileCode2Icon,
  yml: FileCode2Icon,
  zsh: TerminalIcon,
};

function pickIcon(children: React.ReactNode): typeof FileCode2Icon | null {
  if (typeof children !== "string") {
    return null;
  }
  const trimmed = children.trim();
  const last = trimmed.split(/\s+/u).pop() ?? "";
  const dot = last.lastIndexOf(".");
  if (dot < 0 || dot === last.length - 1) {
    return FileCode2Icon;
  }
  const ext = last.slice(dot + 1).toLowerCase();
  return iconMap[ext] ?? FileCode2Icon;
}

function CodeBlockTitle({
  children,
  className,
  icon,
  ...props
}: React.ComponentProps<"div"> & { icon?: typeof FileCode2Icon | null }) {
  const Icon = icon === undefined ? pickIcon(children) : icon;
  return (
    <div
      className={cn(
        "text-foreground group-data-[variant=destructive]/code-block:text-destructive inline-flex min-w-0 items-center gap-1.5 truncate font-sans text-sm font-medium group-data-[size=sm]/code-block:text-xs [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 group-data-[size=sm]/code-block:[&_svg:not([class*='size-'])]:size-3.5",
        className
      )}
      data-slot="code-block-title"
      {...props}
    >
      {Icon ? <Icon /> : null}
      <span className="min-w-0 truncate">{children}</span>
    </div>
  );
}

function CodeBlockActions({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "*:data-[slot=button]:hover:bg-foreground/5 [.dark_&]:*:data-[slot=button]:hover:bg-foreground/10 [[data-slot=code-block]>&]:*:[button]:bg-background [[data-slot=code-block]>&]:*:[button]:ring-foreground/10 -my-1 ms-auto -me-1.5 flex shrink-0 items-center gap-1 [[data-slot=code-block]>&]:absolute [[data-slot=code-block]>&]:end-3 [[data-slot=code-block]>&]:top-3 [[data-slot=code-block]>&]:z-10 [[data-slot=code-block]>&]:m-0 [[data-slot=code-block]>&]:opacity-0 [[data-slot=code-block]>&]:transition-opacity [[data-slot=code-block]>&]:group-focus-within/code-block:opacity-100 [[data-slot=code-block]>&]:group-hover/code-block:opacity-100 group-data-[size=sm]/code-block:[[data-slot=code-block]>&]:end-2 group-data-[size=sm]/code-block:[[data-slot=code-block]>&]:top-2 [[data-slot=code-block]>&]:pointer-coarse:opacity-100 [[data-slot=code-block]>&]:*:[button]:ring-1",
        className
      )}
      data-slot="code-block-actions"
      {...props}
    />
  );
}

function CodeBlockCopyButton({
  value,
  variant = "ghost",
  size = "icon-xs",
  className,
  onClick,
  ...props
}: React.ComponentProps<typeof Button> & { value: string }) {
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    if (!copied) {
      return;
    }

    const timeout = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timeout);
  }, [copied]);

  return (
    <>
      <Button
        aria-label={copied ? "Copied" : "Copy"}
        className={cn(
          "hover:bg-foreground/5 [.dark_&]:hover:bg-foreground/10",
          className
        )}
        data-copied={copied || undefined}
        data-slot="code-block-copy-button"
        onClick={(event: React.MouseEvent<HTMLButtonElement>) => {
          onClick?.(event);
          navigator.clipboard
            .writeText(value)
            .then(() => setCopied(true))
            .catch(() => {});
        }}
        size={size}
        variant={variant}
        {...props}
      >
        {copied ? <CheckIcon /> : <CopyIcon />}
      </Button>
      <span aria-live="polite" className="sr-only">
        {copied ? "Copied" : ""}
      </span>
    </>
  );
}

function CodeBlockContent({
  className,
  children,
  style,
  wrap = false,
  lineNumbers = false,
  startLine = 1,
  ...props
}: React.ComponentProps<"pre"> & {
  wrap?: boolean;
  lineNumbers?: boolean;
  startLine?: number;
}) {
  React.useInsertionEffect(() => {
    installFrakmentComponentStyles(
      "frakment-scroll-fade-code-block",
      scrollFadeStyles
    );
  }, [scrollFadeStyles]);

  return (
    <pre
      className={cn(
        scrollFadeX,
        "min-h-0 min-w-0 [scrollbar-width:thin] overflow-auto px-4 py-4 text-start font-mono text-sm leading-relaxed outline-none group-has-data-[slot=code-block-footer]/code-block:pb-2 group-has-data-[slot=code-block-header]/code-block:pt-2 group-data-[size=sm]/code-block:px-3 group-data-[size=sm]/code-block:py-3 group-data-[size=sm]/code-block:group-has-data-[slot=code-block-header]/code-block:pt-1.5 data-wrap:[mask-image:linear-gradient(to_bottom,transparent_0,black_var(--scroll-fade-t),black_calc(100%_-_var(--scroll-fade-b)),transparent_100%)] data-wrap:wrap-break-word data-wrap:whitespace-pre-wrap data-wrap:[--scroll-fade-b:var(--scroll-fade-size)] data-wrap:[--scroll-fade-size:24px] data-wrap:[--scroll-fade-t:var(--scroll-fade-size)] data-wrap:[-webkit-mask-image:linear-gradient(to_bottom,transparent_0,black_var(--scroll-fade-t),black_calc(100%_-_var(--scroll-fade-b)),transparent_100%)] data-wrap:supports-[animation-timeline:scroll()]:[animation:frakment-scroll-fade-y_linear_both] data-wrap:supports-[animation-timeline:scroll()]:[animation-timeline:scroll(self_y)] [&::-webkit-scrollbar]:h-2 [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-button]:hidden [&::-webkit-scrollbar-corner]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:border-[1.5px] [&::-webkit-scrollbar-thumb]:border-transparent [&::-webkit-scrollbar-thumb]:bg-[rgba(150,150,150,0.65)] [&::-webkit-scrollbar-thumb]:[background-clip:padding-box] [&::-webkit-scrollbar-thumb:hover]:bg-[rgba(150,150,150,0.9)] [&::-webkit-scrollbar-thumb:hover]:[background-clip:padding-box] [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-track-piece]:bg-transparent",
        className
      )}
      data-numbered={lineNumbers || undefined}
      data-slot="code-block-content"
      data-wrap={wrap || undefined}
      dir="ltr"
      style={{ counterReset: `line ${startLine - 1}`, ...style }}
      {...props}
    >
      <code
        className="grid min-h-lh min-w-max content-start in-data-numbered:grid-cols-[auto_1fr] in-data-wrap:min-w-0"
        data-slot="code-block-code"
      >
        {lineNumbers && typeof children === "string"
          ? children
              .replace(/\n$/u, "")
              .split("\n")
              .map((line, index) => (
                <CodeBlockLine key={index}>{line}</CodeBlockLine>
              ))
          : children}
      </code>
    </pre>
  );
}

const codeBlockLineVariants = cva(
  "before:text-muted-foreground after:text-muted-foreground relative -mx-4 block min-h-lh px-4 group-data-[size=sm]/code-block:-mx-3 group-data-[size=sm]/code-block:px-3 before:min-w-6 before:text-end after:absolute after:start-1 after:top-0 after:select-none in-data-numbered:col-span-2 in-data-numbered:grid in-data-numbered:grid-cols-subgrid in-data-numbered:gap-x-3 in-data-numbered:[counter-increment:line] in-data-numbered:before:content-[counter(line)] in-data-numbered:before:select-none in-data-numbered:supports-[content:counter(line)_/_'']:before:content-[counter(line)_/_'']",
  {
    defaultVariants: {
      variant: "default",
    },
    variants: {
      variant: {
        added: "bg-foreground/5 after:content-['+']",
        default: "",
        highlighted: "bg-foreground/5",
        removed: "bg-destructive/10 after:text-destructive after:content-['−']",
      },
    },
  }
);

function CodeBlockLine({
  className,
  variant = "default",
  children,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof codeBlockLineVariants>) {
  const empty =
    children === undefined ||
    children === null ||
    children === "" ||
    (Array.isArray(children) && children.length === 0);

  return (
    <span
      className={cn(codeBlockLineVariants({ variant }), className)}
      data-slot="code-block-line"
      data-variant={variant}
      {...props}
    >
      <span className="min-w-0" data-slot="code-block-line-content">
        {empty ? "\n" : children}
      </span>
    </span>
  );
}

function CodeBlockFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "text-muted-foreground flex min-w-0 shrink-0 items-center gap-2 px-4 pb-4 group-data-[size=sm]/code-block:px-3 group-data-[size=sm]/code-block:pb-3",
        className
      )}
      data-slot="code-block-footer"
      {...props}
    />
  );
}

export {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockFooter,
  CodeBlockHeader,
  CodeBlockLine,
  CodeBlockTitle,
};
