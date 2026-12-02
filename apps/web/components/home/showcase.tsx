"use client";

import {
  Check,
  ChevronLeft,
  ChevronRight,
  CircleExclamationPoint,
  Copy,
  Maximize,
  Monitor,
  RotateCw,
  Smartphone,
  Tablet,
} from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { ComponentPreviewTabs } from "@/components/docs/component-preview-tabs";
import { ButtonGroup } from "@/components/site/button-group";
import { ThemeIcon } from "@/components/site/icons";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/site/select";
import { Button } from "@/components/ui/button";
import { AccordionDemo } from "@/examples/accordion-demo";
import { AttachmentDemo } from "@/examples/attachment-demo";
import { AvatarDemo } from "@/examples/avatar-demo";
import { BadgeDemo } from "@/examples/badge-demo";
import { BreadcrumbDemo } from "@/examples/breadcrumb-demo";
import { ButtonDemo } from "@/examples/button-demo";
import { CardDemo } from "@/examples/card-demo";
import { ChatDemo } from "@/examples/chat-demo";
import { CheckboxDemo } from "@/examples/checkbox-demo";
import { CodeBlockDemo } from "@/examples/code-block-demo";
import { CollapsibleDemo } from "@/examples/collapsible-demo";
import { DialogDemo } from "@/examples/dialog-demo";
import { DropdownMenuDemo } from "@/examples/dropdown-menu-demo";
import { EmptyDemo } from "@/examples/empty-demo";
import { FieldDemo } from "@/examples/field-demo";
import { HoverCardDemo } from "@/examples/hover-card-demo";
import { InputDemo } from "@/examples/input-demo";
import { InputGroupDemo } from "@/examples/input-group-demo";
import { InputOTPDemo } from "@/examples/input-otp-demo";
import { LabelDemo } from "@/examples/label-demo";
import { LoginFormBranded } from "@/examples/login-form-branded";
import { MarkerDemo } from "@/examples/marker-demo";
import { MessageDemo } from "@/examples/message-demo";
import { ModelSelectorDemo } from "@/examples/model-selector-demo";
import { NumberFlowDemo } from "@/examples/number-flow-demo";
import { PaginationDemo } from "@/examples/pagination-demo";
import { PlanDemo } from "@/examples/plan-demo";
import { PopoverDemo } from "@/examples/popover-demo";
import { ProgressDemo } from "@/examples/progress-demo";
import { PromptInputDemo } from "@/examples/prompt-input-demo";
import { RadioGroupDemo } from "@/examples/radio-group-demo";
import { ReasoningDemo } from "@/examples/reasoning-demo";
import { SelectDemo } from "@/examples/select-demo";
import { SeparatorDemo } from "@/examples/separator-demo";
import { SheetDemo } from "@/examples/sheet-demo";
import { ShimmerDemo } from "@/examples/shimmer-demo";
import { SliderDemo } from "@/examples/slider-demo";
import { SlotDemo } from "@/examples/slot-demo";
import { SonnerDemo } from "@/examples/sonner-demo";
import { SpinnerDemo } from "@/examples/spinner-demo";
import { StackTraceDemo } from "@/examples/stack-trace-demo";
import { SubagentDemo } from "@/examples/subagent-demo";
import { SuggestionDemo } from "@/examples/suggestion-demo";
import { SwitchDemo } from "@/examples/switch-demo";
import { TabsDemo } from "@/examples/tabs-demo";
import { TaskDemo } from "@/examples/task-demo";
import { TerminalDemo } from "@/examples/terminal-demo";
import { TestResultsDemo } from "@/examples/test-results-demo";
import { TextareaDemo } from "@/examples/textarea-demo";
import { ToggleDemo } from "@/examples/toggle-demo";
import { ToggleGroupDemo } from "@/examples/toggle-group-demo";
import { ToolDemo } from "@/examples/tool-demo";
import { TooltipDemo } from "@/examples/tooltip-demo";
import { TraceDemo } from "@/examples/trace-demo";
import { useThemeToggle } from "@/hooks/use-theme-toggle";
import { cn } from "@/lib/utils";

const previewGroups = {
  "ai-elements": [
    { id: "chat-demo", label: "Chat", cli: "npx frakment add chat" },
    { id: "plan-demo", label: "Plan", cli: "npx frakment add plan" },
    { id: "tool-demo", label: "Tool", cli: "npx frakment add tool" },
    { id: "message-demo", label: "Message", cli: "npx frakment add message" },
    { id: "reasoning-demo", label: "Reasoning", cli: "npx frakment add trace" },
    {
      id: "stack-trace-demo",
      label: "Stack Trace",
      cli: "npx frakment add trace code-block",
    },
    {
      id: "subagent-demo",
      label: "Subagent",
      cli: "npx frakment add trace tool",
    },
    { id: "task-demo", label: "Task", cli: "npx frakment add task" },
    {
      id: "terminal-demo",
      label: "Terminal",
      cli: "npx frakment add terminal",
    },
    {
      id: "test-results-demo",
      label: "Test Results",
      cli: "npx frakment add trace",
    },
    {
      id: "code-block-demo",
      label: "Code Block",
      cli: "npx frakment add code-block",
    },
    { id: "empty-demo", label: "Empty", cli: "npx frakment add empty" },
    {
      id: "prompt-input-demo",
      label: "Prompt Input",
      cli: "npx frakment add input-group attachment dropdown-menu",
    },
    {
      id: "model-selector-demo",
      label: "Model Selector",
      cli: "npx frakment add dropdown-menu input-group",
    },
    {
      id: "suggestion-demo",
      label: "Suggestion",
      cli: "npx frakment add input-group message",
    },
  ],
  components: [
    { id: "accordion", label: "Accordion", cli: "npx frakment add accordion" },
    {
      id: "attachment",
      label: "Attachment",
      cli: "npx frakment add attachment",
    },
    { id: "avatar", label: "Avatar", cli: "npx frakment add avatar" },
    { id: "badge", label: "Badge", cli: "npx frakment add badge" },
    {
      id: "breadcrumb",
      label: "Breadcrumb",
      cli: "npx frakment add breadcrumb",
    },
    { id: "button", label: "Button", cli: "npx frakment add button" },
    { id: "card", label: "Card", cli: "npx frakment add card" },
    { id: "checkbox", label: "Checkbox", cli: "npx frakment add checkbox" },
    {
      id: "collapsible",
      label: "Collapsible",
      cli: "npx frakment add collapsible",
    },
    {
      id: "code-block",
      label: "Code Block",
      cli: "npx frakment add code-block",
    },
    { id: "dialog", label: "Dialog", cli: "npx frakment add dialog" },
    {
      id: "dropdown-menu",
      label: "Dropdown Menu",
      cli: "npx frakment add dropdown-menu",
    },
    { id: "empty", label: "Empty", cli: "npx frakment add empty" },
    { id: "field", label: "Field", cli: "npx frakment add field" },
    {
      id: "hover-card",
      label: "Hover Card",
      cli: "npx frakment add hover-card",
    },
    { id: "input", label: "Input", cli: "npx frakment add input" },
    {
      id: "input-group",
      label: "Input Group",
      cli: "npx frakment add input-group",
    },
    { id: "input-otp", label: "Input OTP", cli: "npx frakment add input-otp" },
    { id: "label", label: "Label", cli: "npx frakment add label" },
    { id: "marker", label: "Marker", cli: "npx frakment add marker" },
    { id: "message", label: "Message", cli: "npx frakment add message" },
    {
      id: "number-flow",
      label: "Number Flow",
      cli: "npx frakment add number-flow",
    },
    {
      id: "pagination",
      label: "Pagination",
      cli: "npx frakment add pagination",
    },
    { id: "popover", label: "Popover", cli: "npx frakment add popover" },
    { id: "progress", label: "Progress", cli: "npx frakment add progress" },
    {
      id: "radio-group",
      label: "Radio Group",
      cli: "npx frakment add radio-group",
    },
    { id: "select", label: "Select", cli: "npx frakment add select" },
    { id: "separator", label: "Separator", cli: "npx frakment add separator" },
    { id: "sheet", label: "Sheet", cli: "npx frakment add sheet" },
    { id: "shimmer", label: "Shimmer", cli: "npx frakment add shimmer" },
    { id: "slider", label: "Slider", cli: "npx frakment add slider" },
    { id: "sonner", label: "Sonner", cli: "npx frakment add sonner" },
    { id: "spinner", label: "Spinner", cli: "npx frakment add spinner" },
    { id: "switch", label: "Switch", cli: "npx frakment add switch" },
    { id: "tabs", label: "Tabs", cli: "npx frakment add tabs" },
    { id: "textarea", label: "Textarea", cli: "npx frakment add textarea" },
    { id: "toggle", label: "Toggle", cli: "npx frakment add toggle" },
    {
      id: "toggle-group",
      label: "Toggle Group",
      cli: "npx frakment add toggle-group",
    },
    { id: "tooltip", label: "Tooltip", cli: "npx frakment add tooltip" },
    { id: "trace", label: "Trace", cli: "npx frakment add trace" },
  ],
  composites: [
    {
      id: "login-form-branded",
      label: "Branded login",
      cli: "npx frakment add button card field input",
    },
  ],
} as const;

const previews = {
  accordion: AccordionDemo,
  attachment: AttachmentDemo,
  avatar: AvatarDemo,
  badge: BadgeDemo,
  breadcrumb: BreadcrumbDemo,
  button: ButtonDemo,
  card: CardDemo,
  checkbox: CheckboxDemo,
  collapsible: CollapsibleDemo,
  "code-block": CodeBlockDemo,
  dialog: DialogDemo,
  "dropdown-menu": DropdownMenuDemo,
  empty: EmptyDemo,
  field: FieldDemo,
  "hover-card": HoverCardDemo,
  input: InputDemo,
  "input-group": InputGroupDemo,
  "input-otp": InputOTPDemo,
  label: LabelDemo,
  marker: MarkerDemo,
  message: MessageDemo,
  "number-flow": NumberFlowDemo,
  pagination: PaginationDemo,
  popover: PopoverDemo,
  progress: ProgressDemo,
  "radio-group": RadioGroupDemo,
  select: SelectDemo,
  separator: SeparatorDemo,
  sheet: SheetDemo,
  shimmer: ShimmerDemo,
  slider: SliderDemo,
  sonner: SonnerDemo,
  spinner: SpinnerDemo,
  switch: SwitchDemo,
  tabs: TabsDemo,
  textarea: TextareaDemo,
  toggle: ToggleDemo,
  "toggle-group": ToggleGroupDemo,
  tooltip: TooltipDemo,
  "tool-demo": ToolDemo,
  trace: TraceDemo,
  "chat-demo": ChatDemo,
  "plan-demo": PlanDemo,
  "code-block-demo": CodeBlockDemo,
  "empty-demo": EmptyDemo,
  "message-demo": MessageDemo,
  "model-selector-demo": ModelSelectorDemo,
  "prompt-input-demo": PromptInputDemo,
  "reasoning-demo": ReasoningDemo,
  "stack-trace-demo": StackTraceDemo,
  "subagent-demo": SubagentDemo,
  "suggestion-demo": SuggestionDemo,
  "task-demo": TaskDemo,
  "terminal-demo": TerminalDemo,
  "test-results-demo": TestResultsDemo,
  "login-form-branded": LoginFormBranded,
  slot: SlotDemo,
} as const;

type PreviewCategory = keyof typeof previewGroups;
type PreviewViewport = "desktop" | "tablet" | "mobile";

const categoryLabels: Record<PreviewCategory, string> = {
  "ai-elements": "AI Elements",
  components: "Components",
  composites: "Composites",
};

const viewportLabels: Record<PreviewViewport, string> = {
  desktop: "Desktop",
  tablet: "Tablet",
  mobile: "Mobile",
};

function isPreviewCategory(value: string): value is PreviewCategory {
  return value in previewGroups;
}

function shortenCli(cli: string): string {
  const prefix = "npx frakment add ";
  if (!cli.startsWith(prefix)) {
    return cli;
  }
  const packages = cli.slice(prefix.length).split(" ").filter(Boolean);
  if (packages.length <= 1) {
    return cli;
  }
  return `${prefix}${packages[0]} +${packages.length - 1}`;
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

export function Showcase() {
  const frameRef = useRef<HTMLDivElement>(null);
  const [category, setCategory] = useState<PreviewCategory>("components");
  const [itemIndex, setItemIndex] = useState(1);
  const { toggleTheme } = useThemeToggle();
  const [viewport, setViewport] = useState<PreviewViewport>("desktop");
  const [reloadKey, setReloadKey] = useState(0);
  const [copied, setCopied] = useState(false);

  const items = previewGroups[category];
  const activeItem = items[itemIndex] ?? items[0];
  const Preview = previews[activeItem.id];

  const changeCategory = (value: string) => {
    if (isPreviewCategory(value)) {
      setCategory(value);
      setItemIndex(0);
    }
  };

  const changePreview = (value: string) => {
    const index = items.findIndex((item) => item.id === value);
    if (index !== -1) {
      setItemIndex(index);
    }
  };

  const moveItem = (direction: -1 | 1) => {
    setItemIndex(
      (current) => (current + direction + items.length) % items.length
    );
  };

  const copyInstallCommand = async () => {
    try {
      await navigator.clipboard.writeText(activeItem.cli);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch (error) {
      console.error("Could not copy the install command.", error);
    }
  };

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement === frameRef.current) {
        await document.exitFullscreen();
      } else {
        await frameRef.current?.requestFullscreen();
      }
    } catch (error) {
      console.error("Could not toggle preview fullscreen.", error);
    }
  };

  return (
    <section className="container mb-30 flex w-full flex-col items-center gap-6 lg:mb-40">
      <div className="border-muted w-full overflow-hidden rounded-2xl border p-1">
        <div
          className="bg-muted border-border w-full overflow-hidden rounded-xl border p-1.25"
          ref={frameRef}
        >
          <div className="mb-2 flex min-h-12 w-full flex-col items-center justify-between gap-1 lg:mb-0 lg:flex-row">
            <div className="flex w-full items-center justify-between gap-0 lg:justify-start lg:gap-1">
              <div className="flex items-center justify-center gap-1">
                <Select onValueChange={changeCategory} value={category}>
                  <SelectTrigger className="text-foreground data-placeholder:text-foreground border-0 bg-transparent hover:bg-transparent dark:bg-transparent dark:hover:bg-transparent">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(categoryLabels).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <span aria-hidden="true" className="text-neutral-500">
                  /
                </span>

                <Select onValueChange={changePreview} value={activeItem.id}>
                  <SelectTrigger className="text-foreground data-placeholder:text-foreground border-0 bg-transparent hover:bg-transparent dark:bg-transparent dark:hover:bg-transparent">
                    <SelectValue>{activeItem.label}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {items.map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <span className="text-muted-foreground mr-3 hidden text-sm whitespace-nowrap sm:inline">
                  <span className="text-foreground">
                    {activeItem.label} {itemIndex + 1}
                  </span>{" "}
                  of {items.length}
                </span>
              </div>

              <div className="text-foreground flex items-center justify-center gap-1">
                <Button
                  aria-label="Previous preview"
                  className="mr-1 rounded-full"
                  onClick={() => moveItem(-1)}
                  size="icon-xs"
                  title="Previous preview"
                  variant="outline"
                >
                  <ChevronLeft className="-ml-0.5" />
                </Button>
                <Button
                  aria-label="Next preview"
                  className="rounded-full"
                  onClick={() => moveItem(1)}
                  size="icon-xs"
                  title="Next preview"
                  variant="outline"
                >
                  <ChevronRight className="-mr-0.5" />
                </Button>
              </div>
            </div>

            <div className="flex w-full items-center justify-between gap-1 lg:justify-end">
              <ButtonGroup className="text-foreground ml-2.5 lg:ml-0">
                <Button
                  aria-label="Reload preview"
                  onClick={() => setReloadKey((key) => key + 1)}
                  size="icon-sm"
                  title="Reload preview"
                  variant="outline"
                >
                  <RotateCw className="size-3.5" />
                </Button>

                <Select
                  onValueChange={(value) =>
                    setViewport(value as PreviewViewport)
                  }
                  value={viewport}
                >
                  <SelectTrigger
                    aria-label="Preview viewport"
                    as={Button}
                    className="dark:hover:bg-input/50 hover:bg-input/50 data-placeholder:text-foreground bg-transparent dark:bg-transparent [&>span:last-child]:hidden"
                    size="sm"
                    variant="outline"
                  >
                    <SelectValue>
                      {viewport === "desktop" ? (
                        <Monitor className="size-3.5" />
                      ) : viewport === "tablet" ? (
                        <Tablet className="size-3.5" />
                      ) : (
                        <Smartphone className="size-3.5" />
                      )}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="desktop">
                      <Monitor className="size-3.5" /> {viewportLabels.desktop}
                    </SelectItem>
                    <SelectItem value="tablet">
                      <Tablet className="size-3.5" /> {viewportLabels.tablet}
                    </SelectItem>
                    <SelectItem value="mobile">
                      <Smartphone className="size-3.5" />{" "}
                      {viewportLabels.mobile}
                    </SelectItem>
                  </SelectContent>
                </Select>

                <Button
                  aria-label="Toggle theme"
                  onClick={toggleTheme}
                  size="icon-sm"
                  title="Toggle theme"
                  variant="outline"
                >
                  <ThemeIcon className="size-3.5" strokeWidth="1.5" />
                </Button>
                <Button
                  aria-label={`Lihat dokumentasi ${activeItem.label}`}
                  size="icon-sm"
                  title={`Dokumentasi ${activeItem.label}`}
                  variant="outline"
                >
                  <Link
                    className="flex h-full w-full items-center justify-center"
                    href={getDocsUrl(category, activeItem.id)}
                  >
                    <CircleExclamationPoint className="size-3.5" />
                  </Link>
                </Button>
                <Button
                  aria-label="Toggle fullscreen preview"
                  onClick={toggleFullscreen}
                  size="icon-sm"
                  title="Toggle fullscreen"
                  variant="outline"
                >
                  <Maximize className="size-3.5" />
                </Button>
              </ButtonGroup>

              <Button
                aria-label={`Copy ${activeItem.cli}`}
                className="text-foreground"
                onClick={copyInstallCommand}
                size="sm"
                title={activeItem.cli}
                variant="outline"
              >
                {copied ? (
                  <Check className="size-3.5 transition-opacity duration-300" />
                ) : (
                  <Copy className="size-3.5 transition-opacity duration-300" />
                )}
                <span className="ml-1.5 hidden font-mono text-xs md:inline">
                  {shortenCli(activeItem.cli)}
                </span>
              </Button>
            </div>
          </div>

          <div
            className={cn(
              "mx-auto flex min-h-100 max-w-full items-center justify-center overflow-auto rounded-lg bg-(--site-canvas) transition-all duration-500 ease-in-out md:min-h-125 lg:min-h-200",
              viewport === "desktop" && "w-full",
              viewport === "tablet" && "w-3xl",
              viewport === "mobile" && "w-97.5"
            )}
          >
            <ComponentPreviewTabs
              align="center"
              className="m-0 h-full w-fit rounded-none border-0"
              component={<Preview key={reloadKey} />}
              hideCode
              source={null}
            />
          </div>
        </div>
      </div>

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
