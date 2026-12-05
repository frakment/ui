"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import type { ParsedMotion } from "@/lib/motion";
import { parseMotion, useReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

type DrawerDirection = "top" | "right" | "bottom" | "left";
const DRAWER_TRANSITION_DURATION = 500;

interface DrawerContextValue {
  contentRef: React.RefObject<HTMLDivElement | null>;
  descriptionId: string | null;
  direction: DrawerDirection;
  motion: ParsedMotion | null;
  open: boolean;
  setDescriptionId: (id: string | null) => void;
  setOpen: (open: boolean) => void;
  setTitleId: (id: string | null) => void;
  titleId: string | null;
  triggerRef: React.RefObject<HTMLElement | null>;
}

const DrawerContext = React.createContext<DrawerContextValue | null>(null);

function useDrawerContext() {
  const context = React.useContext(DrawerContext);
  if (!context) {
    throw new Error("Drawer components must be used within <Drawer>.");
  }
  return context;
}

const focusableSelector =
  'a[href],button:not([disabled]),textarea:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])';

function getFocusable(root: HTMLElement | null): HTMLElement[] {
  if (!root) {
    return [];
  }
  return Array.from(
    root.querySelectorAll<HTMLElement>(focusableSelector)
  ).filter((element) => !element.hasAttribute("disabled"));
}

interface DrawerProps {
  children?: React.ReactNode;
  defaultOpen?: boolean;
  direction?: DrawerDirection;
  motion?: string;
  onOpenChange?: (open: boolean) => void;
  open?: boolean;
}

function Drawer({
  children,
  defaultOpen = false,
  direction = "bottom",
  motion: motionProp,
  onOpenChange,
  open: openProp,
}: DrawerProps) {
  const isControlled = openProp !== undefined;
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen);
  const open = isControlled ? openProp : uncontrolledOpen;
  const contentRef = React.useRef<HTMLDivElement | null>(null);
  const triggerRef = React.useRef<HTMLElement | null>(null);
  const motion = React.useMemo(() => parseMotion(motionProp), [motionProp]);
  const [titleId, setTitleId] = React.useState<string | null>(null);
  const [descriptionId, setDescriptionId] = React.useState<string | null>(null);
  const setOpen = React.useCallback(
    (nextOpen: boolean) => {
      if (!isControlled) {
        setUncontrolledOpen(nextOpen);
      }
      onOpenChange?.(nextOpen);
    },
    [isControlled, onOpenChange]
  );
  const context = React.useMemo<DrawerContextValue>(
    () => ({
      contentRef,
      descriptionId,
      direction,
      motion,
      open,
      setDescriptionId,
      setOpen,
      setTitleId,
      titleId,
      triggerRef,
    }),
    [descriptionId, direction, motion, open, setOpen, titleId]
  );

  return (
    <DrawerContext.Provider value={context}>
      <div data-slot="drawer" data-state={open ? "open" : "closed"}>
        {children}
      </div>
    </DrawerContext.Provider>
  );
}

type DrawerTriggerProps = Omit<
  React.ComponentPropsWithoutRef<"button">,
  "ref"
> & {
  as?: React.ElementType;
  asChild?: boolean;
  ref?: React.Ref<HTMLElement>;
};

function DrawerTrigger({
  as,
  asChild,
  children,
  onClick,
  ref,
  ...props
}: DrawerTriggerProps) {
  const context = useDrawerContext();
  const setRef = React.useCallback(
    (node: HTMLElement | null) => {
      context.triggerRef.current = node;
      if (typeof ref === "function") {
        ref(node);
      } else if (ref) {
        (ref as React.MutableRefObject<HTMLElement | null>).current = node;
      }
    },
    [context.triggerRef, ref]
  );
  const handleClick = (event: React.MouseEvent<HTMLElement>) => {
    onClick?.(event as never);
    if (!event.defaultPrevented) {
      context.setOpen(true);
    }
  };

  if (asChild && React.isValidElement(children)) {
    const child = children as React.ReactElement<{
      onClick?: (event: React.MouseEvent<HTMLElement>) => void;
      ref?: React.Ref<HTMLElement>;
    }>;
    return React.cloneElement(child, {
      ...props,
      "data-slot": "drawer-trigger",
      onClick: (event: React.MouseEvent<HTMLElement>) => {
        child.props.onClick?.(event);
        handleClick(event);
      },
      ref: setRef,
    } as never);
  }

  const Component = (as ?? "button") as React.ElementType;
  return (
    <Component
      data-slot="drawer-trigger"
      {...props}
      onClick={handleClick}
      ref={setRef}
      type={as ? undefined : "button"}
    >
      {children}
    </Component>
  );
}

type DrawerCloseProps = Omit<
  React.ComponentPropsWithoutRef<"button">,
  "ref"
> & {
  as?: React.ElementType;
  asChild?: boolean;
  ref?: React.Ref<HTMLElement>;
};

function DrawerClose({
  as,
  asChild,
  children,
  onClick,
  ref,
  ...props
}: DrawerCloseProps) {
  const context = useDrawerContext();
  const setRef = React.useCallback(
    (node: HTMLElement | null) => {
      if (typeof ref === "function") {
        ref(node);
      } else if (ref) {
        (ref as React.MutableRefObject<HTMLElement | null>).current = node;
      }
    },
    [ref]
  );
  const handleClick = (event: React.MouseEvent<HTMLElement>) => {
    onClick?.(event as never);
    if (!event.defaultPrevented) {
      context.setOpen(false);
    }
  };

  if (asChild && React.isValidElement(children)) {
    const child = children as React.ReactElement<{
      onClick?: (event: React.MouseEvent<HTMLElement>) => void;
      ref?: React.Ref<HTMLElement>;
    }>;
    return React.cloneElement(child, {
      ...props,
      "data-slot": "drawer-close",
      onClick: (event: React.MouseEvent<HTMLElement>) => {
        child.props.onClick?.(event);
        handleClick(event);
      },
      ref: setRef,
    } as never);
  }

  const Component = (as ?? "button") as React.ElementType;
  return (
    <Component
      data-slot="drawer-close"
      {...props}
      onClick={handleClick}
      ref={setRef}
      type={as ? undefined : "button"}
    >
      {children}
    </Component>
  );
}

function DrawerOverlay({
  className,
  onClick,
  style,
  ...props
}: React.ComponentProps<"div">) {
  const context = useDrawerContext();
  const reduce =
    useReducedMotion() ||
    context.motion?.disabled === true ||
    context.motion?.duration === 0;
  const transition = context.motion
    ? `opacity ${context.motion.duration}ms ${context.motion.easing}`
    : `opacity ${DRAWER_TRANSITION_DURATION}ms ease-out`;
  return (
    <div
      aria-hidden="true"
      className={cn("fixed inset-0 z-50 bg-black/50", className)}
      data-slot="drawer-overlay"
      data-state={context.open ? "open" : "closed"}
      onClick={(event) => {
        onClick?.(event);
        if (
          context.open &&
          !event.defaultPrevented &&
          event.target === event.currentTarget
        ) {
          context.setOpen(false);
        }
      }}
      style={{
        animation: reduce ? "none" : undefined,
        opacity: context.open ? 1 : 0,
        pointerEvents: context.open ? "auto" : "none",
        transition: reduce ? "none" : transition,
        ...style,
      }}
      {...props}
    />
  );
}

function DrawerHandle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "bg-muted mx-auto mt-4 h-2 w-[100px] shrink-0 rounded-full",
        className
      )}
      data-slot="drawer-handle"
      {...props}
    />
  );
}

type DrawerContentProps = Omit<React.ComponentPropsWithoutRef<"div">, "ref"> & {
  direction?: DrawerDirection;
  ref?: React.Ref<HTMLDivElement>;
};

function DrawerContent({
  children,
  className,
  direction: directionProp,
  onKeyDown,
  onPointerCancel,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  ref,
  style,
  ...props
}: DrawerContentProps) {
  const context = useDrawerContext();
  const { contentRef, descriptionId, open, setOpen, titleId, triggerRef } =
    context;
  const direction = directionProp ?? context.direction;
  const reduce =
    useReducedMotion() ||
    context.motion?.disabled === true ||
    context.motion?.duration === 0;
  const transitionDuration =
    context.motion?.duration ?? DRAWER_TRANSITION_DURATION;
  const [mounted, setMounted] = React.useState(false);
  const [entered, setEntered] = React.useState(false);
  const [dragOffset, setDragOffset] = React.useState(0);
  const dragStart = React.useRef<{
    coordinate: number;
    pointerId: number;
    size: number;
  } | null>(null);
  const dragOffsetRef = React.useRef(0);

  React.useEffect(() => {
    if (open) {
      setMounted(true);
    }
  }, [open]);

  React.useEffect(() => {
    if (!(open && mounted)) {
      return;
    }
    contentRef.current?.getBoundingClientRect();
    const frame = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(frame);
  }, [contentRef, mounted, open]);

  React.useEffect(() => {
    if (open) {
      return;
    }
    setEntered(false);
    if (reduce) {
      setMounted(false);
      return;
    }
    const timer = window.setTimeout(
      () => setMounted(false),
      transitionDuration
    );
    return () => window.clearTimeout(timer);
  }, [open, reduce, transitionDuration]);

  const setRef = React.useCallback(
    (node: HTMLDivElement | null) => {
      contentRef.current = node;
      if (typeof ref === "function") {
        ref(node);
      } else if (ref) {
        (ref as React.MutableRefObject<HTMLDivElement | null>).current = node;
      }
    },
    [contentRef, ref]
  );

  React.useEffect(() => {
    if (!(open && mounted)) {
      return;
    }
    const previousFocus = document.activeElement as HTMLElement | null;
    const focusables = getFocusable(contentRef.current);
    (focusables[0] ?? contentRef.current)?.focus();
    return () => {
      if (previousFocus?.isConnected) {
        previousFocus.focus();
      } else {
        triggerRef.current?.focus();
      }
    };
  }, [contentRef, mounted, open, triggerRef]);

  React.useEffect(() => {
    if (!open) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setOpen(false);
        return;
      }
      if (event.key !== "Tab") {
        return;
      }

      const root = contentRef.current;
      if (!root) {
        return;
      }
      const focusables = getFocusable(root);
      if (focusables.length === 0) {
        event.preventDefault();
        root.focus();
        return;
      }
      const first = focusables[0];
      const last = focusables.at(-1);
      if (!(first && last)) {
        return;
      }
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !root.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (active === last || !root.contains(active))
      ) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [contentRef, open, setOpen]);

  const handlePointerDown: React.PointerEventHandler<HTMLDivElement> = (
    event
  ) => {
    onPointerDown?.(event);
    if (
      event.defaultPrevented ||
      !(event.target instanceof Element) ||
      !event.target.closest('[data-slot="drawer-handle"]')
    ) {
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    dragStart.current = {
      coordinate:
        direction === "left" || direction === "right"
          ? event.clientX
          : event.clientY,
      pointerId: event.pointerId,
      size:
        direction === "left" || direction === "right"
          ? rect.width
          : rect.height,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const handlePointerMove: React.PointerEventHandler<HTMLDivElement> = (
    event
  ) => {
    onPointerMove?.(event);
    const start = dragStart.current;
    if (
      !start ||
      event.pointerId !== start.pointerId ||
      event.defaultPrevented
    ) {
      return;
    }
    const coordinate =
      direction === "right"
        ? event.clientX
        : direction === "left"
          ? -event.clientX
          : direction === "bottom"
            ? event.clientY
            : -event.clientY;
    const startCoordinate =
      direction === "right"
        ? start.coordinate
        : direction === "left"
          ? -start.coordinate
          : direction === "bottom"
            ? start.coordinate
            : -start.coordinate;
    const offset = Math.max(0, coordinate - startCoordinate);
    dragOffsetRef.current = offset;
    setDragOffset(offset);
    if (offset > 0) {
      event.preventDefault();
    }
  };

  const handlePointerUp: React.PointerEventHandler<HTMLDivElement> = (
    event
  ) => {
    onPointerUp?.(event);
    const start = dragStart.current;
    if (
      start &&
      event.pointerId === start.pointerId &&
      start.size > 0 &&
      dragOffsetRef.current >= start.size * 0.25
    ) {
      setOpen(false);
    }
    dragStart.current = null;
    dragOffsetRef.current = 0;
    setDragOffset(0);
  };

  const handlePointerCancel: React.PointerEventHandler<HTMLDivElement> = (
    event
  ) => {
    onPointerCancel?.(event);
    dragStart.current = null;
    dragOffsetRef.current = 0;
    setDragOffset(0);
  };

  if (!mounted || typeof document === "undefined") {
    return null;
  }

  const dragTransform =
    direction === "right"
      ? `translate3d(${dragOffset}px,0,0)`
      : direction === "left"
        ? `translate3d(${-dragOffset}px,0,0)`
        : direction === "bottom"
          ? `translate3d(0,${dragOffset}px,0)`
          : `translate3d(0,${-dragOffset}px,0)`;
  const closedTransform = {
    bottom: "translateY(100%)",
    left: "translateX(-100%)",
    right: "translateX(100%)",
    top: "translateY(-100%)",
  }[direction];

  return createPortal(
    <>
      <DrawerOverlay />
      <div
        {...props}
        aria-describedby={descriptionId ?? undefined}
        aria-labelledby={titleId ?? undefined}
        aria-modal="true"
        className={cn(
          "group/drawer-content bg-background fixed z-50 flex flex-col gap-4 overflow-hidden shadow-lg",
          "data-[side=top]:inset-x-0 data-[side=top]:top-0 data-[side=top]:max-h-[80vh] data-[side=top]:overflow-y-auto data-[side=top]:rounded-b-lg data-[side=top]:border-b",
          "data-[side=bottom]:inset-x-0 data-[side=bottom]:bottom-0 data-[side=bottom]:max-h-[80vh] data-[side=bottom]:overflow-y-auto data-[side=bottom]:rounded-t-lg data-[side=bottom]:border-t",
          "data-[side=left]:inset-y-0 data-[side=left]:left-0 data-[side=left]:h-full data-[side=left]:w-3/4 data-[side=left]:max-w-sm data-[side=left]:rounded-r-lg data-[side=left]:border-r",
          "data-[side=right]:inset-y-0 data-[side=right]:right-0 data-[side=right]:h-full data-[side=right]:w-3/4 data-[side=right]:max-w-sm data-[side=right]:rounded-l-lg data-[side=right]:border-l",
          className
        )}
        data-side={direction}
        data-slot="drawer-content"
        data-state={open ? "open" : "closed"}
        onKeyDown={(event) => {
          onKeyDown?.(event);
        }}
        onPointerCancel={handlePointerCancel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        ref={setRef}
        role="dialog"
        style={{
          opacity: entered ? 1 : 0,
          transform:
            dragOffset > 0
              ? dragTransform
              : entered
                ? "translate3d(0,0,0)"
                : closedTransform,
          transition: reduce
            ? "none"
            : dragStart.current
              ? "none"
              : context.motion
                ? `opacity ${context.motion.duration}ms ${context.motion.easing}, transform ${context.motion.duration}ms ${context.motion.easing}`
                : `opacity ${DRAWER_TRANSITION_DURATION}ms ease-out, transform ${DRAWER_TRANSITION_DURATION}ms cubic-bezier(0.32, 0.72, 0, 1)`,
          ...style,
        }}
        tabIndex={-1}
      >
        <DrawerHandle />
        {children}
      </div>
    </>,
    document.body
  );
}

const DrawerHeader = ({ className, ...props }: React.ComponentProps<"div">) => (
  <div
    className={cn("flex flex-col gap-1.5 p-4 text-left", className)}
    data-slot="drawer-header"
    {...props}
  />
);

const DrawerFooter = ({ className, ...props }: React.ComponentProps<"div">) => (
  <div
    className={cn("mt-auto flex flex-col gap-2 p-4", className)}
    data-slot="drawer-footer"
    {...props}
  />
);

const DrawerTitle = ({
  className,
  id,
  ...props
}: React.ComponentProps<"h2">) => {
  const context = useDrawerContext();
  const generatedId = React.useId();
  const titleId = id ?? generatedId;
  React.useEffect(() => {
    context.setTitleId(titleId);
    return () => context.setTitleId(null);
  }, [context.setTitleId, titleId]);
  return (
    <h2
      className={cn("text-foreground font-semibold", className)}
      data-slot="drawer-title"
      id={titleId}
      {...props}
    />
  );
};

const DrawerDescription = ({
  className,
  id,
  ...props
}: React.ComponentProps<"p">) => {
  const context = useDrawerContext();
  const generatedId = React.useId();
  const descriptionId = id ?? generatedId;
  React.useEffect(() => {
    context.setDescriptionId(descriptionId);
    return () => context.setDescriptionId(null);
  }, [context.setDescriptionId, descriptionId]);
  return (
    <p
      className={cn("text-muted-foreground text-sm", className)}
      data-slot="drawer-description"
      id={descriptionId}
      {...props}
    />
  );
};

const DrawerPortal = ({ children }: { children?: React.ReactNode }) => (
  <>{children}</>
);

export {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHandle,
  DrawerHeader,
  DrawerOverlay,
  DrawerPortal,
  DrawerTitle,
  DrawerTrigger,
};
