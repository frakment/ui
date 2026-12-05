"use client";

import * as React from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface CommandItemData {
  disabled: boolean;
  elementRef: React.RefObject<HTMLDivElement | null>;
  groupId: string | null;
  id: string;
  keywords?: string[];
  onSelect: (value: string) => void;
  textValue: string;
  value: string;
}

type CommandFilter = (
  value: string,
  search: string,
  keywords?: string[]
) => number;

interface CommandContextValue {
  activeItemId: string | null;
  activeValue: string;
  filteredItems: CommandItemData[];
  isGroupVisible: (groupId: string) => boolean;
  isItemVisible: (itemId: string) => boolean;
  isReady: boolean;
  listId: string;
  moveActive: (direction: 1 | -1) => void;
  query: string;
  registerItem: (item: CommandItemData) => () => void;
  selectItem: (itemId: string) => void;
  setActiveValue: (value: string) => void;
  setQuery: (value: string) => void;
  setStartOrEnd: (position: "start" | "end") => void;
}

const CommandContext = React.createContext<CommandContextValue | null>(null);
const CommandGroupContext = React.createContext<string | null>(null);

function useCommandContext() {
  const context = React.useContext(CommandContext);
  if (!context) {
    throw new Error("Command components must be used within <Command>.");
  }
  return context;
}

function getTextContent(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(getTextContent).join(" ");
  }
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return getTextContent(node.props.children);
  }
  return "";
}

function sortItemsByDocumentOrder(items: CommandItemData[]) {
  return [...items].sort((first, second) => {
    const firstNode = first.elementRef.current;
    const secondNode = second.elementRef.current;
    if (!(firstNode && secondNode) || firstNode === secondNode) {
      return 0;
    }

    const position = firstNode.compareDocumentPosition(secondNode);
    if (position === Node.DOCUMENT_POSITION_FOLLOWING) {
      return -1;
    }
    if (position === Node.DOCUMENT_POSITION_PRECEDING) {
      return 1;
    }
    return 0;
  });
}

function defaultFilter(value: string, search: string, keywords: string[] = []) {
  return `${value} ${keywords.join(" ")}`.toLowerCase().includes(search)
    ? 1
    : 0;
}

type CommandProps = Omit<
  React.ComponentPropsWithoutRef<"div">,
  "onSelect" | "value"
> & {
  defaultValue?: string;
  filter?: CommandFilter;
  onSelect?: (value: string) => void;
  onValueChange?: (value: string) => void;
  value?: string;
};

function Command({
  children,
  className,
  defaultValue,
  filter = defaultFilter,
  onSelect,
  onValueChange,
  value,
  ...props
}: CommandProps) {
  const commandId = React.useId();
  const listId = `${commandId}-list`;
  const [query, setQuery] = React.useState("");
  const [isReady, setIsReady] = React.useState(false);
  const [items, setItems] = React.useState<CommandItemData[]>([]);
  const [uncontrolledValue, setUncontrolledValue] = React.useState(
    defaultValue ?? ""
  );
  const isControlled = value !== undefined;
  const requestedValue = isControlled ? value : uncontrolledValue;
  const search = query.trim().toLowerCase();

  React.useEffect(() => {
    setIsReady(true);
  }, []);

  const registerItem = React.useCallback((item: CommandItemData) => {
    setItems((current) => {
      const existingIndex = current.findIndex(
        (currentItem) => currentItem.id === item.id
      );
      const next =
        existingIndex === -1
          ? [...current, item]
          : current.map((currentItem) =>
              currentItem.id === item.id ? item : currentItem
            );
      return sortItemsByDocumentOrder(next);
    });

    return () => {
      setItems((current) =>
        current.filter((currentItem) => currentItem.id !== item.id)
      );
    };
  }, []);

  const filteredItems = items.filter((item) => {
    if (!search) {
      return true;
    }
    return (
      filter(item.value, search, [...(item.keywords ?? []), item.textValue]) > 0
    );
  });
  const enabledItems = filteredItems.filter((item) => !item.disabled);
  const activeItem =
    enabledItems.find((item) => item.value === requestedValue) ??
    enabledItems[0] ??
    null;
  const visibleItemIds = new Set(filteredItems.map((item) => item.id));
  const visibleGroupIds = new Set(
    filteredItems.flatMap((item) => (item.groupId ? [item.groupId] : []))
  );
  const registeredGroupIds = new Set(
    items.flatMap((item) => (item.groupId ? [item.groupId] : []))
  );

  const setActiveValue = React.useCallback(
    (nextValue: string) => {
      if (!isControlled) {
        setUncontrolledValue(nextValue);
      }
      onValueChange?.(nextValue);
    },
    [isControlled, onValueChange]
  );

  React.useEffect(() => {
    if (isReady && requestedValue !== (activeItem?.value ?? "")) {
      setActiveValue(activeItem?.value ?? "");
    }
  }, [activeItem, isReady, requestedValue, setActiveValue]);

  const moveActive = React.useCallback(
    (direction: 1 | -1) => {
      if (enabledItems.length === 0) {
        return;
      }
      const currentIndex = enabledItems.findIndex(
        (item) => item.id === activeItem?.id
      );
      const nextIndex =
        currentIndex === -1
          ? direction === 1
            ? 0
            : enabledItems.length - 1
          : (currentIndex + direction + enabledItems.length) %
            enabledItems.length;
      const nextItem = enabledItems[nextIndex];
      if (nextItem) {
        setActiveValue(nextItem.value);
      }
    },
    [activeItem, enabledItems, setActiveValue]
  );

  const setStartOrEnd = React.useCallback(
    (position: "start" | "end") => {
      const nextItem =
        position === "start" ? enabledItems[0] : enabledItems.at(-1);
      if (nextItem) {
        setActiveValue(nextItem.value);
      }
    },
    [enabledItems, setActiveValue]
  );

  const selectItem = React.useCallback(
    (itemId: string) => {
      const item = items.find((registeredItem) => registeredItem.id === itemId);
      if (!item || item.disabled || !visibleItemIds.has(itemId)) {
        return;
      }
      setActiveValue(item.value);
      item.onSelect(item.value);
      onSelect?.(item.value);
    },
    [items, onSelect, setActiveValue, visibleItemIds]
  );

  const isItemVisible = React.useCallback(
    (itemId: string) => !isReady || visibleItemIds.has(itemId),
    [isReady, visibleItemIds]
  );

  const isGroupVisible = React.useCallback(
    (groupId: string) =>
      !(isReady && registeredGroupIds.has(groupId)) ||
      visibleGroupIds.has(groupId),
    [isReady, registeredGroupIds, visibleGroupIds]
  );

  const activeItemId = activeItem?.id ?? null;
  const context = React.useMemo<CommandContextValue>(
    () => ({
      activeItemId,
      activeValue: activeItem?.value ?? "",
      filteredItems,
      isGroupVisible,
      isItemVisible,
      isReady,
      listId,
      moveActive,
      query,
      registerItem,
      selectItem,
      setActiveValue,
      setQuery,
      setStartOrEnd,
    }),
    [
      activeItem,
      activeItemId,
      filteredItems,
      isGroupVisible,
      isItemVisible,
      isReady,
      listId,
      moveActive,
      query,
      registerItem,
      selectItem,
      setActiveValue,
      setStartOrEnd,
    ]
  );

  return (
    <CommandContext.Provider value={context}>
      <div
        className={cn(
          "bg-popover text-popover-foreground flex h-full w-full flex-col overflow-hidden rounded-md",
          className
        )}
        data-slot="command"
        {...props}
      >
        {children}
      </div>
    </CommandContext.Provider>
  );
}

type CommandDialogProps = Omit<
  React.ComponentProps<typeof Dialog>,
  "children"
> & {
  children: React.ReactNode;
  className?: string;
  description?: string;
  showCloseButton?: boolean;
  title?: string;
};

function CommandDialog({
  children,
  className,
  description = "Search for a command to run.",
  showCloseButton = true,
  title = "Command palette",
  ...props
}: CommandDialogProps) {
  return (
    <Dialog {...props}>
      <DialogHeader className="sr-only">
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <DialogContent
        className={cn("overflow-hidden p-0", className)}
        showCloseButton={showCloseButton}
      >
        {children}
      </DialogContent>
    </Dialog>
  );
}

type CommandInputProps = Omit<
  React.ComponentPropsWithoutRef<"input">,
  "value"
> & {
  onValueChange?: (value: string) => void;
  value?: string;
};

function CommandInput({
  "aria-label": ariaLabel,
  className,
  onChange,
  onKeyDown,
  onValueChange,
  value,
  ...props
}: CommandInputProps) {
  const context = useCommandContext();
  const currentValue = value ?? context.query;

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event);
    if (
      event.defaultPrevented ||
      event.nativeEvent.isComposing ||
      event.key === "Process"
    ) {
      return;
    }

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      context.moveActive(event.key === "ArrowDown" ? 1 : -1);
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      context.setStartOrEnd(event.key === "Home" ? "start" : "end");
    } else if (event.key === "Enter" && context.activeItemId) {
      event.preventDefault();
      context.selectItem(context.activeItemId);
    }
  };

  return (
    <div
      className="flex h-12 items-center gap-2 border-b px-3"
      data-slot="command-input-wrapper"
    >
      <svg
        aria-hidden="true"
        className="size-4 shrink-0 opacity-50"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
        viewBox="0 0 24 24"
      >
        <circle cx="11" cy="11" r="8" />
        <path d="m21 21-4.35-4.35" />
      </svg>
      <input
        aria-activedescendant={context.activeItemId ?? undefined}
        aria-autocomplete="list"
        aria-controls={context.listId}
        aria-expanded="true"
        aria-label={ariaLabel ?? "Search commands"}
        className={cn(
          "placeholder:text-muted-foreground flex h-10 w-full rounded-md bg-transparent py-3 text-sm outline-hidden disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        data-slot="command-input"
        onChange={(event) => {
          context.setQuery(event.currentTarget.value);
          onValueChange?.(event.currentTarget.value);
          onChange?.(event);
        }}
        onKeyDown={handleKeyDown}
        role="combobox"
        type="text"
        value={currentValue}
        {...props}
      />
    </div>
  );
}

type CommandListProps = React.ComponentPropsWithoutRef<"div">;

function CommandList({ className, ...props }: CommandListProps) {
  const context = useCommandContext();

  return (
    <div
      aria-label="Command options"
      className={cn(
        "max-h-[300px] scroll-py-1 overflow-x-hidden overflow-y-auto",
        className
      )}
      data-slot="command-list"
      id={context.listId}
      role="listbox"
      {...props}
    />
  );
}

type CommandEmptyProps = React.ComponentPropsWithoutRef<"div">;

function CommandEmpty({ className, hidden, ...props }: CommandEmptyProps) {
  const context = useCommandContext();
  const isEmpty = context.isReady && context.filteredItems.length === 0;

  return (
    <div
      aria-disabled="true"
      aria-selected="false"
      className={cn("py-6 text-center text-sm", className)}
      data-slot="command-empty"
      hidden={hidden || !isEmpty}
      role="option"
      tabIndex={-1}
      {...props}
    />
  );
}

type CommandGroupProps = React.ComponentPropsWithoutRef<"div"> & {
  heading?: React.ReactNode;
};

function CommandGroup({
  children,
  className,
  heading,
  hidden,
  ...props
}: CommandGroupProps) {
  const context = useCommandContext();
  const groupId = React.useId();
  const headingId = React.useId();

  return (
    <CommandGroupContext.Provider value={groupId}>
      <div
        aria-labelledby={heading ? headingId : undefined}
        className={cn(
          "text-foreground [&_[data-slot=command-group-heading]]:text-muted-foreground overflow-hidden p-1 [&_[data-slot=command-group-heading]]:px-2 [&_[data-slot=command-group-heading]]:py-1.5 [&_[data-slot=command-group-heading]]:text-xs [&_[data-slot=command-group-heading]]:font-medium",
          className
        )}
        data-slot="command-group"
        hidden={hidden || !context.isGroupVisible(groupId)}
        role="group"
        {...props}
      >
        {heading ? (
          <div data-slot="command-group-heading" id={headingId}>
            {heading}
          </div>
        ) : null}
        {children}
      </div>
    </CommandGroupContext.Provider>
  );
}

type CommandSeparatorProps = React.ComponentPropsWithoutRef<"div">;

function CommandSeparator({
  hidden,
  className,
  ...props
}: CommandSeparatorProps) {
  const context = useCommandContext();

  return (
    <div
      aria-hidden="true"
      className={cn("bg-border -mx-1 h-px", className)}
      data-slot="command-separator"
      hidden={hidden || Boolean(context.query.trim())}
      role="separator"
      {...props}
    />
  );
}

type CommandItemProps = Omit<
  React.ComponentPropsWithoutRef<"div">,
  "onSelect" | "value"
> & {
  disabled?: boolean;
  keywords?: string[];
  onHighlight?: () => void;
  onSelect?: (value: string) => void;
  value?: string;
};

const CommandItem = React.forwardRef<HTMLDivElement, CommandItemProps>(
  function CommandItem(
    {
      "aria-label": ariaLabel,
      children,
      className,
      disabled = false,
      hidden,
      keywords,
      onClick,
      onHighlight,
      onMouseMove,
      onSelect,
      value: valueProp,
      ...props
    },
    forwardedRef
  ) {
    const context = useCommandContext();
    const groupId = React.useContext(CommandGroupContext);
    const itemId = React.useId();
    const elementRef = React.useRef<HTMLDivElement>(null);
    const textValue = getTextContent(children).trim();
    const value = valueProp ?? (textValue || itemId);
    const onSelectRef = React.useRef(onSelect);
    const onHighlightRef = React.useRef(onHighlight);
    onSelectRef.current = onSelect;
    onHighlightRef.current = onHighlight;

    const select = React.useCallback(
      (selectedValue: string) => onSelectRef.current?.(selectedValue),
      []
    );
    const item = React.useMemo<CommandItemData>(
      () => ({
        disabled,
        elementRef,
        groupId,
        id: itemId,
        keywords,
        onSelect: select,
        textValue,
        value,
      }),
      [disabled, groupId, itemId, keywords, select, textValue, value]
    );

    React.useLayoutEffect(
      () => context.registerItem(item),
      [context.registerItem, item]
    );

    React.useEffect(() => {
      if (context.isReady && context.activeItemId === itemId) {
        onHighlightRef.current?.();
        elementRef.current?.scrollIntoView?.({ block: "nearest" });
      }
    }, [context.activeItemId, context.isReady, itemId]);

    const setRef = React.useCallback(
      (node: HTMLDivElement | null) => {
        elementRef.current = node;
        if (typeof forwardedRef === "function") {
          forwardedRef(node);
        } else if (forwardedRef) {
          forwardedRef.current = node;
        }
      },
      [forwardedRef]
    );
    const isActive = context.activeItemId === itemId;

    return (
      <div
        {...props}
        aria-disabled={disabled || undefined}
        aria-label={ariaLabel ?? (textValue ? undefined : value)}
        aria-selected={isActive}
        className={cn(
          "[&_svg:not([class*='text-'])]:text-muted-foreground data-[selected=true]:bg-muted data-[selected=true]:text-foreground relative flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
          className
        )}
        data-disabled={disabled ? "true" : "false"}
        data-selected={isActive ? "true" : "false"}
        data-slot="command-item"
        hidden={hidden || !context.isItemVisible(itemId)}
        id={itemId}
        onClick={(event) => {
          onClick?.(event);
          if (!event.defaultPrevented) {
            context.selectItem(itemId);
          }
        }}
        onMouseMove={(event) => {
          onMouseMove?.(event);
          if (!(event.defaultPrevented || disabled)) {
            context.setActiveValue(value);
          }
        }}
        ref={setRef}
        role="option"
        tabIndex={-1}
      >
        {children}
      </div>
    );
  }
);

type CommandShortcutProps = React.ComponentPropsWithoutRef<"span">;

function CommandShortcut({ className, ...props }: CommandShortcutProps) {
  return (
    <span
      className={cn(
        "text-muted-foreground ml-auto text-xs tracking-widest",
        className
      )}
      data-slot="command-shortcut"
      {...props}
    />
  );
}

export {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
};
