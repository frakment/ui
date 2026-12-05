"use client";

import * as React from "react";

import { parseMotion, useReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

type CarouselEvent = "reInit" | "select";
type CarouselAlign = "start" | "center" | "end";
type CarouselOrientation = "horizontal" | "vertical";

interface MotionEasing {
  dispose: () => void;
  getProgress: (progress: number) => number;
}

function cubicBezierCoordinate(t: number, p1: number, p2: number) {
  const inverse = 1 - t;
  return 3 * inverse * inverse * t * p1 + 3 * inverse * t * t * p2 + t * t * t;
}

function createMotionEasing(easing: string): MotionEasing | null {
  const namedCurves: Record<string, [number, number, number, number]> = {
    ease: [0.25, 0.1, 0.25, 1],
    "ease-in": [0.42, 0, 1, 1],
    "ease-in-out": [0.42, 0, 0.58, 1],
    "ease-out": [0, 0, 0.58, 1],
  };
  const bezierMatch = easing.match(
    /^cubic-bezier\(\s*(-?\d*\.?\d+)\s*,\s*(-?\d*\.?\d+)\s*,\s*(-?\d*\.?\d+)\s*,\s*(-?\d*\.?\d+)\s*\)$/u
  );
  const curve: [number, number, number, number] | undefined = bezierMatch
    ? [
        Number(bezierMatch[1]),
        Number(bezierMatch[2]),
        Number(bezierMatch[3]),
        Number(bezierMatch[4]),
      ]
    : namedCurves[easing];

  if (easing === "linear") {
    return { dispose: () => undefined, getProgress: (progress) => progress };
  }

  if (
    curve &&
    curve[0] >= 0 &&
    curve[0] <= 1 &&
    curve[2] >= 0 &&
    curve[2] <= 1
  ) {
    const [x1, y1, x2, y2] = curve;
    return {
      dispose: () => undefined,
      getProgress: (progress) => {
        if (progress <= 0 || progress >= 1) {
          return progress;
        }
        let low = 0;
        let high = 1;
        for (let index = 0; index < 16; index += 1) {
          const midpoint = (low + high) / 2;
          if (cubicBezierCoordinate(midpoint, x1, x2) < progress) {
            low = midpoint;
          } else {
            high = midpoint;
          }
        }
        return cubicBezierCoordinate((low + high) / 2, y1, y2);
      },
    };
  }

  const stepsMatch = easing.match(
    /^steps\(\s*(\d+)\s*(?:,\s*(start|end|jump-start|jump-end|jump-none|jump-both)\s*)?\)$/u
  );
  const stepCount =
    easing === "step-start"
      ? 1
      : easing === "step-end"
        ? 1
        : stepsMatch
          ? Number(stepsMatch[1])
          : 0;
  const stepPosition =
    easing === "step-start"
      ? "start"
      : easing === "step-end"
        ? "end"
        : (stepsMatch?.[2] ?? "end");

  if (stepCount > 0 && !(stepPosition === "jump-none" && stepCount < 2)) {
    return {
      dispose: () => undefined,
      getProgress: (progress) => {
        if (progress >= 1) {
          return 1;
        }
        const step = Math.floor(progress * stepCount);
        if (stepPosition === "start" || stepPosition === "jump-start") {
          return Math.min(1, (step + 1) / stepCount);
        }
        if (stepPosition === "jump-none") {
          return step / (stepCount - 1);
        }
        if (stepPosition === "jump-both") {
          return (step + 1) / (stepCount + 1);
        }
        return step / stepCount;
      },
    };
  }

  if (
    typeof CSS !== "undefined" &&
    typeof CSS.supports === "function" &&
    CSS.supports("animation-timing-function", easing) &&
    typeof KeyframeEffect !== "undefined" &&
    typeof Animation !== "undefined"
  ) {
    const effect = new KeyframeEffect(
      document.createElement("div"),
      [{ opacity: 0 }, { opacity: 1 }],
      { duration: 1, easing, fill: "both" }
    );
    const animation = new Animation(effect, document.timeline);
    animation.pause();
    return {
      dispose: () => animation.cancel(),
      getProgress: (progress) => {
        animation.currentTime = progress;
        return animation.effect?.getComputedTiming().progress ?? progress;
      },
    };
  }

  return null;
}

export interface CarouselOptions {
  align?: CarouselAlign;
  dragFree?: boolean;
  draggable?: boolean;
  loop?: boolean;
  slidesToScroll?: number | "auto";
  startIndex?: number;
}

export interface CarouselApi {
  canScrollNext: () => boolean;
  canScrollPrev: () => boolean;
  off: (event: CarouselEvent, listener: () => void) => void;
  on: (event: CarouselEvent, listener: () => void) => void;
  scrollNext: () => void;
  scrollPrev: () => void;
  scrollSnapList: () => number[];
  scrollTo: (index: number) => void;
  selectedScrollSnap: () => number;
}

interface CarouselSnapData {
  centerSnapIndexes: number[];
  logicalIndexes: number[];
  loopEnabled: boolean;
  points: number[];
}

interface CarouselContextValue {
  align: CarouselAlign;
  cancelMotion: () => void;
  canScrollNext: boolean;
  canScrollPrev: boolean;
  dragFree: boolean;
  loopEnabled: boolean;
  loopRequested: boolean;
  onClickCapture: (event: React.MouseEvent<HTMLDivElement>) => void;
  onKeyDown: (event: React.KeyboardEvent<HTMLDivElement>) => void;
  onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => void;
  onPointerMove: (event: React.PointerEvent<HTMLDivElement>) => void;
  onPointerUp: (event: React.PointerEvent<HTMLDivElement>) => void;
  orientation: CarouselOrientation;
  scrollNext: () => void;
  scrollPrev: () => void;
  setTrack: (node: HTMLDivElement | null) => void;
  setViewport: (node: HTMLDivElement | null) => void;
}

const CarouselContext = React.createContext<CarouselContextValue | null>(null);

function useCarousel() {
  const context = React.useContext(CarouselContext);

  if (!context) {
    throw new Error("Carousel components must be used inside Carousel.");
  }

  return context;
}

interface CarouselProps extends Omit<React.ComponentProps<"div">, "onSelect"> {
  motion?: string;
  onSelect?: (index: number) => void;
  opts?: CarouselOptions;
  orientation?: CarouselOrientation;
  setApi?: (api: CarouselApi | undefined) => void;
}

function Carousel({
  children,
  className,
  motion,
  onKeyDown: onRootKeyDown,
  onSelect,
  opts,
  orientation = "horizontal",
  role,
  setApi,
  tabIndex,
  ...props
}: CarouselProps) {
  const reduceMotion = useReducedMotion();
  const motionRef = React.useRef(motion);
  motionRef.current = motion;
  const reduceMotionRef = React.useRef(reduceMotion);
  reduceMotionRef.current = reduceMotion;
  const viewportRef = React.useRef<HTMLDivElement | null>(null);
  const trackRef = React.useRef<HTMLDivElement | null>(null);
  const optionsRef = React.useRef<Required<CarouselOptions>>({
    align: "center",
    draggable: true,
    dragFree: false,
    loop: false,
    slidesToScroll: 1,
    startIndex: 0,
  });
  optionsRef.current = {
    align: opts?.align ?? "center",
    draggable: opts?.draggable ?? true,
    dragFree: opts?.dragFree ?? false,
    loop: opts?.loop ?? false,
    slidesToScroll: opts?.slidesToScroll ?? 1,
    startIndex: opts?.startIndex ?? 0,
  };
  const align = opts?.align ?? "center";
  const dragFree = opts?.dragFree ?? false;
  const loop = opts?.loop ?? false;

  const snapPointsRef = React.useRef<number[]>([0]);
  const snapLogicalIndexesRef = React.useRef<number[]>([0]);
  const centerSnapIndexesRef = React.useRef<number[]>([0]);
  const selectedIndexRef = React.useRef(0);
  const targetIndexRef = React.useRef(0);
  const loopEnabledRef = React.useRef(false);
  const motionAnimationRef = React.useRef<{ cancel: () => void } | null>(null);
  const rebaseLoopRef = React.useRef<() => void>(() => undefined);
  const listenersRef = React.useRef<Record<CarouselEvent, Set<() => void>>>({
    reInit: new Set(),
    select: new Set(),
  });
  const onSelectRef = React.useRef(onSelect);
  onSelectRef.current = onSelect;

  const [selectedIndex, setSelectedIndex] = React.useState(0);
  const [snapCount, setSnapCount] = React.useState(1);
  const [loopEnabled, setLoopEnabled] = React.useState(false);

  const emit = React.useCallback((event: CarouselEvent) => {
    for (const listener of listenersRef.current[event]) {
      listener();
    }
  }, []);

  const getAxis = React.useCallback(
    () => (orientation === "horizontal" ? "x" : "y"),
    [orientation]
  );

  const getScrollPosition = React.useCallback(() => {
    const viewport = viewportRef.current;
    if (!viewport) {
      return 0;
    }
    return getAxis() === "x" ? viewport.scrollLeft : viewport.scrollTop;
  }, [getAxis]);

  const getSnapPoints = React.useCallback(() => {
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (!(viewport && track)) {
      return {
        centerSnapIndexes: [0],
        logicalIndexes: [0],
        loopEnabled: false,
        points: [0],
      } satisfies CarouselSnapData;
    }

    const axis = getAxis();
    const viewportSize =
      axis === "x" ? viewport.clientWidth : viewport.clientHeight;
    const scrollSize =
      axis === "x" ? viewport.scrollWidth : viewport.scrollHeight;
    const maxScroll = Math.max(0, scrollSize - viewportSize);
    const viewportRect = viewport.getBoundingClientRect();
    const scrollPosition = getScrollPosition();
    const items = Array.from(track.children).filter(
      (child): child is HTMLElement =>
        child instanceof HTMLElement && child.hasAttribute("data-carousel-item")
    );

    if (items.length === 0) {
      return {
        centerSnapIndexes: [0],
        logicalIndexes: [0],
        loopEnabled: false,
        points: [0],
      } satisfies CarouselSnapData;
    }

    const snapItems = items.map(
      (item) => item.querySelector<HTMLElement>("[data-carousel-snap]") ?? item
    );
    const itemPositions = snapItems.map((item) => {
      const rect = item.getBoundingClientRect();
      return {
        size: axis === "x" ? rect.width : rect.height,
        start:
          scrollPosition +
          (axis === "x"
            ? rect.left - viewportRect.left
            : rect.top - viewportRect.top),
      };
    });
    const realIndexes = items.flatMap((item, index) =>
      item.hasAttribute("data-carousel-clone") ? [] : [index]
    );
    const realPositions = realIndexes.map((index) => itemPositions[index]);
    const cycleSize =
      (realPositions.at(-1)?.start ?? 0) +
      (realPositions.at(-1)?.size ?? 0) -
      (realPositions[0]?.start ?? 0);
    const loopEnabled =
      optionsRef.current.loop &&
      realIndexes.length > 1 &&
      cycleSize > viewportSize + 1;
    const requestedStep = optionsRef.current.slidesToScroll;
    const groupStarts: number[] = [0];
    if (requestedStep === "auto") {
      let groupStart = 0;
      for (let index = 1; index < realPositions.length; index += 1) {
        const groupStartPosition = realPositions[groupStart].start;
        const itemEnd = realPositions[index].start + realPositions[index].size;
        if (itemEnd - groupStartPosition > viewportSize + 1) {
          groupStarts.push(index);
          groupStart = index;
        }
      }
    } else {
      const step = Number.isFinite(requestedStep)
        ? Math.max(1, Math.floor(requestedStep))
        : 1;
      for (let index = step; index < realIndexes.length; index += step) {
        groupStarts.push(index);
      }
    }

    const align = optionsRef.current.align;
    const groups = groupStarts
      .map((slideIndex) => {
        const position = realPositions[slideIndex];
        const alignOffset =
          align === "center"
            ? (viewportSize - position.size) / 2
            : align === "end"
              ? viewportSize - position.size
              : 0;
        return {
          point: Math.max(0, Math.min(maxScroll, position.start - alignOffset)),
          slideIndex,
        };
      })
      .filter(
        (group, index, list) =>
          index === 0 || Math.abs(group.point - list[index - 1].point) > 1
      );
    const groupIndexes = new Map(
      groups.map((group, index) => [group.slideIndex, index])
    );
    const candidates: Array<{
      cycle: number;
      logicalIndex: number;
      physicalIndex: number;
    }> = [];
    const realStartIndex = realIndexes[0];

    if (loopEnabled) {
      for (const cycle of [-1, 0, 1]) {
        for (const group of groups) {
          const physicalIndex =
            realStartIndex + cycle * realIndexes.length + group.slideIndex;
          if (physicalIndex >= 0 && physicalIndex < items.length) {
            candidates.push({
              cycle,
              logicalIndex: groupIndexes.get(group.slideIndex) ?? 0,
              physicalIndex,
            });
          }
        }
      }
    } else {
      for (const group of groups) {
        candidates.push({
          cycle: 0,
          logicalIndex: groupIndexes.get(group.slideIndex) ?? 0,
          physicalIndex: realStartIndex + group.slideIndex,
        });
      }
    }

    const snapIndexes = new Set(
      candidates.map((candidate) => candidate.physicalIndex)
    );
    for (const [index, item] of snapItems.entries()) {
      item.style.scrollSnapAlign = snapIndexes.has(index) ? align : "none";
      item.style.scrollSnapStop =
        requestedStep === 1 || requestedStep === "auto" ? "always" : "normal";
    }

    const points: number[] = [];
    const logicalIndexes: number[] = [];
    const centerSnapIndexes: number[] = Array.from(
      { length: groups.length },
      () => 0
    );

    for (const candidate of candidates) {
      const { size: itemSize, start: itemStart } =
        itemPositions[candidate.physicalIndex];
      const alignOffset =
        align === "center"
          ? (viewportSize - itemSize) / 2
          : align === "end"
            ? viewportSize - itemSize
            : 0;
      const point = Math.max(0, Math.min(maxScroll, itemStart - alignOffset));
      const existingIndex =
        points.length > 0 && Math.abs(point - (points.at(-1) ?? 0)) <= 1
          ? points.length - 1
          : -1;
      const snapIndex = existingIndex >= 0 ? existingIndex : points.length;

      if (existingIndex < 0) {
        points.push(point);
        logicalIndexes.push(candidate.logicalIndex);
      }
      if (candidate.cycle === 0) {
        centerSnapIndexes[candidate.logicalIndex] = snapIndex;
      }
    }

    return {
      centerSnapIndexes,
      logicalIndexes,
      loopEnabled,
      points,
    } satisfies CarouselSnapData;
  }, [getAxis, getScrollPosition]);
  const updateSelectedIndex = React.useCallback(() => {
    const points = snapPointsRef.current;
    const currentScroll = getScrollPosition();
    const nearestIndex = points.reduce(
      (closestIndex, point, index) =>
        Math.abs(point - currentScroll) <
        Math.abs(points[closestIndex] - currentScroll)
          ? index
          : closestIndex,
      0
    );
    const logicalIndex = snapLogicalIndexesRef.current[nearestIndex] ?? 0;

    targetIndexRef.current = nearestIndex;
    if (logicalIndex !== selectedIndexRef.current) {
      selectedIndexRef.current = logicalIndex;
      targetIndexRef.current = nearestIndex;
      setSelectedIndex(logicalIndex);
      onSelectRef.current?.(logicalIndex);
      emit("select");
    }
  }, [emit, getScrollPosition]);

  const measure = React.useCallback(() => {
    const snapData = getSnapPoints();
    const previousPoints = snapPointsRef.current;
    const previousLoopEnabled = loopEnabledRef.current;
    const changed =
      snapData.points.length !== previousPoints.length ||
      snapData.points.some(
        (point, index) => Math.abs(point - previousPoints[index]) > 1
      ) ||
      snapData.loopEnabled !== previousLoopEnabled;
    snapPointsRef.current = snapData.points;
    snapLogicalIndexesRef.current = snapData.logicalIndexes;
    centerSnapIndexesRef.current = snapData.centerSnapIndexes;
    loopEnabledRef.current = snapData.loopEnabled;
    setLoopEnabled(snapData.loopEnabled);
    setSnapCount(snapData.centerSnapIndexes.length);
    updateSelectedIndex();

    if (changed) {
      emit("reInit");
    }
  }, [emit, getSnapPoints, updateSelectedIndex]);

  const cancelMotionAnimation = React.useCallback(() => {
    const activeAnimation = motionAnimationRef.current;
    motionAnimationRef.current = null;
    activeAnimation?.cancel();
  }, []);

  const scrollToPhysicalIndex = React.useCallback(
    (index: number, immediate = false) => {
      const viewport = viewportRef.current;
      const points = snapPointsRef.current;
      if (!viewport || points.length === 0 || !Number.isFinite(index)) {
        return;
      }

      const lastIndex = points.length - 1;
      const normalizedIndex = Math.max(
        0,
        Math.min(lastIndex, Math.trunc(index))
      );
      const position = points[normalizedIndex];
      targetIndexRef.current = normalizedIndex;
      cancelMotionAnimation();
      if (Math.abs(position - getScrollPosition()) <= 0.5) {
        return;
      }

      const motionValue = motionRef.current;
      const parsedMotion =
        motionValue === undefined ? null : parseMotion(motionValue);
      const easing =
        motionValue !== undefined &&
        parsedMotion &&
        !parsedMotion.disabled &&
        parsedMotion.duration > 0 &&
        !reduceMotionRef.current
          ? createMotionEasing(parsedMotion.easing)
          : null;
      const isImmediate =
        immediate ||
        reduceMotionRef.current ||
        (motionValue !== undefined &&
          (!parsedMotion ||
            parsedMotion.disabled ||
            parsedMotion.duration <= 0 ||
            !easing));

      if (motionValue !== undefined && !isImmediate && parsedMotion && easing) {
        const startPosition = getScrollPosition();
        const previousScrollBehavior = viewport.style.scrollBehavior;
        const previousScrollSnapType = viewport.style.scrollSnapType;
        let frameId = 0;
        let startTime: number | undefined;
        let active = true;
        const restore = () => {
          if (!active) {
            return;
          }
          active = false;
          window.cancelAnimationFrame(frameId);
          easing.dispose();
          viewport.style.scrollBehavior = previousScrollBehavior;
          viewport.style.scrollSnapType = previousScrollSnapType;
          if (motionAnimationRef.current === animation) {
            motionAnimationRef.current = null;
          }
        };
        const animation = { cancel: restore };
        motionAnimationRef.current = animation;
        viewport.style.scrollBehavior = "auto";
        viewport.style.scrollSnapType = "none";

        const animate = (time: number) => {
          if (!active) {
            return;
          }
          startTime ??= time;
          const progress = Math.min(
            1,
            (time - startTime) / parsedMotion.duration
          );
          const nextPosition =
            startPosition +
            (position - startPosition) * easing.getProgress(progress);
          if (getAxis() === "x") {
            viewport.scrollLeft = nextPosition;
          } else {
            viewport.scrollTop = nextPosition;
          }

          if (progress < 1) {
            frameId = window.requestAnimationFrame(animate);
          } else {
            restore();
            rebaseLoopRef.current();
          }
        };

        frameId = window.requestAnimationFrame(animate);
        return;
      }

      const previousScrollBehavior = viewport.style.scrollBehavior;
      const previousScrollSnapType = viewport.style.scrollSnapType;
      const behavior =
        motionValue === undefined && !reduceMotionRef.current && !immediate
          ? "smooth"
          : "auto";
      if (behavior === "auto") {
        viewport.style.scrollBehavior = "auto";
        viewport.style.scrollSnapType = "none";
      }
      if (getAxis() === "x") {
        viewport.scrollTo({ left: position, behavior });
      } else {
        viewport.scrollTo({ top: position, behavior });
      }
      if (behavior === "auto") {
        window.requestAnimationFrame(() => {
          viewport.style.scrollBehavior = previousScrollBehavior;
          viewport.style.scrollSnapType = previousScrollSnapType;
        });
      }
    },
    [cancelMotionAnimation, getAxis, getScrollPosition]
  );

  const scrollTo = React.useCallback(
    (index: number, immediate = false) => {
      const centerIndexes = centerSnapIndexesRef.current;
      if (centerIndexes.length === 0 || !Number.isFinite(index)) {
        return;
      }

      const normalizedIndex = loopEnabledRef.current
        ? ((Math.trunc(index) % centerIndexes.length) + centerIndexes.length) %
          centerIndexes.length
        : Math.max(0, Math.min(centerIndexes.length - 1, Math.trunc(index)));
      scrollToPhysicalIndex(centerIndexes[normalizedIndex], immediate);
    },
    [scrollToPhysicalIndex]
  );

  const canScrollPrev = React.useCallback(
    () =>
      centerSnapIndexesRef.current.length > 1 &&
      (loopEnabledRef.current || selectedIndexRef.current > 0),
    []
  );

  const canScrollNext = React.useCallback(
    () =>
      centerSnapIndexesRef.current.length > 1 &&
      (loopEnabledRef.current ||
        selectedIndexRef.current < centerSnapIndexesRef.current.length - 1),
    []
  );

  const scrollPrev = React.useCallback(() => {
    const count = centerSnapIndexesRef.current.length;
    if (count < 2) {
      return;
    }
    if (loopEnabledRef.current) {
      scrollToPhysicalIndex(targetIndexRef.current - 1);
      return;
    }
    scrollTo(selectedIndexRef.current - 1);
  }, [scrollTo, scrollToPhysicalIndex]);

  const scrollNext = React.useCallback(() => {
    const count = centerSnapIndexesRef.current.length;
    if (count < 2) {
      return;
    }
    if (loopEnabledRef.current) {
      scrollToPhysicalIndex(targetIndexRef.current + 1);
      return;
    }
    scrollTo(selectedIndexRef.current + 1);
  }, [scrollTo, scrollToPhysicalIndex]);

  const api = React.useMemo<CarouselApi>(
    () => ({
      canScrollNext,
      canScrollPrev,
      off: (event, listener) => listenersRef.current[event].delete(listener),
      on: (event, listener) => {
        listenersRef.current[event].add(listener);
      },
      scrollNext,
      scrollPrev,
      scrollSnapList: () => {
        const points = snapPointsRef.current;
        const centerPoints = centerSnapIndexesRef.current.map(
          (index) => points[index] ?? 0
        );
        const firstPoint = centerPoints[0] ?? 0;
        const lastPoint = centerPoints.at(-1) ?? firstPoint;
        const range = lastPoint - firstPoint;
        return centerPoints.map((point) =>
          range === 0 ? 0 : (point - firstPoint) / range
        );
      },
      scrollTo,
      selectedScrollSnap: () => selectedIndexRef.current,
    }),
    [canScrollNext, canScrollPrev, scrollNext, scrollPrev, scrollTo]
  );

  const dragRef = React.useRef<{
    active: boolean;
    pointerId: number;
    scrollPosition: number;
    startPosition: number;
  } | null>(null);
  const suppressClickRef = React.useRef(false);

  const onKeyDown = React.useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
        return;
      }
      if (
        event.target instanceof HTMLElement &&
        event.target.closest(
          "a, button, input, select, textarea, [contenteditable='true']"
        )
      ) {
        return;
      }
      const key = event.key;
      const previousKey =
        orientation === "horizontal" ? "ArrowLeft" : "ArrowUp";
      const nextKey = orientation === "horizontal" ? "ArrowRight" : "ArrowDown";

      if (key === previousKey || key === "Home") {
        event.preventDefault();
        if (key === "Home") {
          scrollTo(0);
        } else {
          scrollPrev();
        }
      } else if (key === nextKey || key === "End") {
        event.preventDefault();
        if (key === "End") {
          scrollTo(centerSnapIndexesRef.current.length - 1);
        } else {
          scrollNext();
        }
      }
    },
    [orientation, scrollNext, scrollPrev, scrollTo]
  );

  const onPointerDown = React.useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      cancelMotionAnimation();
      if (
        !optionsRef.current.draggable ||
        event.pointerType !== "mouse" ||
        event.button !== 0
      ) {
        return;
      }

      const axisPosition = getAxis() === "x" ? event.clientX : event.clientY;
      dragRef.current = {
        active: false,
        pointerId: event.pointerId,
        scrollPosition: getScrollPosition(),
        startPosition: axisPosition,
      };
    },
    [cancelMotionAnimation, getAxis, getScrollPosition]
  );

  const onPointerMove = React.useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) {
        return;
      }

      const axisPosition = getAxis() === "x" ? event.clientX : event.clientY;
      const delta = axisPosition - drag.startPosition;

      if (!drag.active && Math.abs(delta) < 5) {
        return;
      }

      if (!drag.active) {
        drag.active = true;
        event.currentTarget.setPointerCapture?.(event.pointerId);
      }

      event.preventDefault();
      const viewport = viewportRef.current;
      if (viewport) {
        if (getAxis() === "x") {
          viewport.scrollLeft = drag.scrollPosition - delta;
        } else {
          viewport.scrollTop = drag.scrollPosition - delta;
        }
      }
    },
    [getAxis]
  );

  const onPointerUp = React.useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) {
        return;
      }

      dragRef.current = null;
      if (drag.active) {
        event.currentTarget.releasePointerCapture?.(event.pointerId);
        suppressClickRef.current = true;
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 0);
      }
    },
    []
  );

  const onClickCapture = React.useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (suppressClickRef.current) {
        event.preventDefault();
        event.stopPropagation();
      }
    },
    []
  );

  const rebaseLoop = React.useCallback(() => {
    if (!loopEnabledRef.current || motionAnimationRef.current) {
      return;
    }

    const viewport = viewportRef.current;
    const points = snapPointsRef.current;
    if (!viewport || points.length === 0) {
      return;
    }

    const currentScroll = getScrollPosition();
    const nearestIndex = points.reduce(
      (closestIndex, point, index) =>
        Math.abs(point - currentScroll) <
        Math.abs(points[closestIndex] - currentScroll)
          ? index
          : closestIndex,
      0
    );
    const logicalIndex = snapLogicalIndexesRef.current[nearestIndex] ?? 0;
    const centerIndex = centerSnapIndexesRef.current[logicalIndex];

    if (centerIndex === undefined || centerIndex === nearestIndex) {
      return;
    }

    const previousScrollBehavior = viewport.style.scrollBehavior;
    viewport.style.scrollBehavior = "auto";
    if (getAxis() === "x") {
      viewport.scrollLeft = points[centerIndex];
    } else {
      viewport.scrollTop = points[centerIndex];
    }
    targetIndexRef.current = centerIndex;
    window.requestAnimationFrame(() => {
      viewport.style.scrollBehavior = previousScrollBehavior;
    });
  }, [getAxis, getScrollPosition]);
  rebaseLoopRef.current = rebaseLoop;

  React.useEffect(() => {
    if (reduceMotion) {
      cancelMotionAnimation();
      rebaseLoop();
    }
  }, [cancelMotionAnimation, reduceMotion, rebaseLoop]);

  const setViewport = React.useCallback((node: HTMLDivElement | null) => {
    viewportRef.current = node;
  }, []);

  const setTrack = React.useCallback((node: HTMLDivElement | null) => {
    trackRef.current = node;
  }, []);

  React.useEffect(() => {
    setApi?.(api);
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (!(viewport && track)) {
      return;
    }

    const handleScroll = () => {
      if (!(loopEnabledRef.current || optionsRef.current.dragFree)) {
        const firstSnap = snapPointsRef.current[0] ?? 0;
        const lastSnap = snapPointsRef.current.at(-1) ?? firstSnap;
        const currentScroll = getScrollPosition();
        const boundedScroll = Math.max(
          firstSnap,
          Math.min(lastSnap, currentScroll)
        );
        if (Math.abs(currentScroll - boundedScroll) > 1) {
          if (getAxis() === "x") {
            viewport.scrollLeft = boundedScroll;
          } else {
            viewport.scrollTop = boundedScroll;
          }
        }
      }
      updateSelectedIndex();
      if (loopEnabledRef.current) {
        window.clearTimeout(settleTimer);
        settleTimer = window.setTimeout(rebaseLoop, 120);
      }
    };
    const handleScrollEnd = () => {
      window.clearTimeout(settleTimer);
      rebaseLoop();
    };
    let settleTimer = 0;
    viewport.addEventListener("scroll", handleScroll, { passive: true });
    viewport.addEventListener("scrollend", handleScrollEnd);

    const resizeObserver =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver(measure);
    resizeObserver?.observe(viewport);
    resizeObserver?.observe(track);

    const observeItems = () => {
      for (const child of Array.from(track.children)) {
        if (
          child instanceof HTMLElement &&
          child.hasAttribute("data-carousel-item")
        ) {
          resizeObserver?.observe(child);
        }
      }
    };
    observeItems();

    const mutationObserver =
      typeof MutationObserver === "undefined"
        ? undefined
        : new MutationObserver(() => {
            observeItems();
            measure();
          });
    mutationObserver?.observe(track, { childList: true });

    measure();
    scrollTo(optionsRef.current.startIndex, true);

    return () => {
      cancelMotionAnimation();
      viewport.removeEventListener("scroll", handleScroll);
      viewport.removeEventListener("scrollend", handleScrollEnd);
      window.clearTimeout(settleTimer);
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
      setApi?.(undefined);
    };
  }, [
    cancelMotionAnimation,
    getAxis,
    getScrollPosition,
    measure,
    rebaseLoop,
    scrollTo,
    setApi,
    updateSelectedIndex,
  ]);

  React.useEffect(() => {
    measure();
  }, [align, measure, opts?.slidesToScroll, orientation]);

  const contextValue = React.useMemo<CarouselContextValue>(
    () => ({
      align,
      canScrollNext:
        snapCount > 1 && (loopEnabled || selectedIndex < snapCount - 1),
      canScrollPrev: snapCount > 1 && (loopEnabled || selectedIndex > 0),
      cancelMotion: cancelMotionAnimation,
      dragFree,
      loopEnabled,
      loopRequested: loop,
      onClickCapture,
      onKeyDown,
      onPointerDown,
      onPointerMove,
      onPointerUp,
      orientation,
      scrollNext,
      scrollPrev,
      setTrack,
      setViewport,
    }),
    [
      align,
      cancelMotionAnimation,
      dragFree,
      loop,
      loopEnabled,
      onClickCapture,
      onKeyDown,
      onPointerDown,
      onPointerMove,
      onPointerUp,
      orientation,
      scrollNext,
      scrollPrev,
      selectedIndex,
      setTrack,
      setViewport,
      snapCount,
    ]
  );

  return (
    <CarouselContext.Provider value={contextValue}>
      <div
        aria-label={props["aria-label"] ?? "Carousel"}
        aria-roledescription="carousel"
        className={cn("relative", className)}
        data-orientation={orientation}
        data-slot="carousel"
        onKeyDown={(event) => {
          onKeyDown(event);
          onRootKeyDown?.(event);
        }}
        role={role ?? "region"}
        tabIndex={tabIndex ?? 0}
        {...props}
      >
        {children}
      </div>
    </CarouselContext.Provider>
  );
}

interface CarouselContentProps extends React.ComponentProps<"div"> {
  viewportClassName?: string;
}

function CarouselContent({
  children,
  className,
  onClickCapture,
  onKeyDown,
  onPointerCancel,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onWheel,
  style,
  viewportClassName,
  ...props
}: CarouselContentProps) {
  const context = useCarousel();
  const horizontal = context.orientation === "horizontal";
  const trackElementRef = React.useRef<HTMLDivElement | null>(null);
  const slides = React.Children.toArray(children);
  const renderedChildren = context.loopRequested
    ? [
        ...slides.map((slide, index) => cloneLoopSlide(slide, index, "before")),
        ...slides,
        ...slides.map((slide, index) => cloneLoopSlide(slide, index, "after")),
      ]
    : children;
  const setTrack = React.useCallback(
    (node: HTMLDivElement | null) => {
      trackElementRef.current = node;
      context.setTrack(node);
    },
    [context.setTrack]
  );

  React.useEffect(() => {
    if (!context.loopRequested) {
      return;
    }

    const clonedIds = trackElementRef.current?.querySelectorAll<HTMLElement>(
      "[data-carousel-clone][id], [data-carousel-clone] [id]"
    );
    clonedIds?.forEach((element) => element.removeAttribute("id"));
  }, [context.loopRequested]);

  return (
    <div
      aria-label="Slides"
      className={cn(
        "[scrollbar-width:none] overscroll-contain scroll-smooth motion-reduce:scroll-auto [&::-webkit-scrollbar]:hidden",
        horizontal
          ? "overflow-x-auto overflow-y-hidden"
          : "overflow-x-hidden overflow-y-auto",
        viewportClassName
      )}
      data-slot="carousel-viewport"
      onClickCapture={(event) => {
        context.onClickCapture(event);
        onClickCapture?.(event);
      }}
      onKeyDown={onKeyDown}
      onPointerCancel={(event) => {
        context.onPointerUp(event);
        onPointerCancel?.(event);
      }}
      onPointerDown={(event) => {
        context.onPointerDown(event);
        onPointerDown?.(event);
      }}
      onPointerMove={(event) => {
        context.onPointerMove(event);
        onPointerMove?.(event);
      }}
      onPointerUp={(event) => {
        context.onPointerUp(event);
        onPointerUp?.(event);
      }}
      onWheel={(event) => {
        context.cancelMotion();
        onWheel?.(event);
      }}
      ref={context.setViewport}
      role="group"
      style={{
        scrollSnapType: `${horizontal ? "x" : "y"} ${context.dragFree ? "proximity" : "mandatory"}`,
        ...style,
      }}
      {...props}
    >
      <div
        className={cn(
          "flex",
          horizontal ? "-ml-4 flex-row" : "-mt-4 flex-col",
          className
        )}
        data-slot="carousel-content"
        ref={setTrack}
      >
        {renderedChildren}
      </div>
    </div>
  );
}

function cloneLoopSlide(
  slide: React.ReactNode,
  index: number,
  position: "after" | "before"
) {
  if (
    !React.isValidElement<
      React.ComponentProps<typeof CarouselItem> & {
        "data-carousel-clone"?: "after" | "before";
      }
    >(slide) ||
    slide.type === React.Fragment
  ) {
    return null;
  }

  return React.cloneElement(slide, {
    "aria-hidden": true,
    "data-carousel-clone": position,
    inert: true,
    key: `carousel-${position}-${index}`,
  });
}

function CarouselItem({
  children,
  className,
  style,
  ...props
}: React.ComponentProps<"div">) {
  const { align, orientation } = useCarousel();
  const horizontal = orientation === "horizontal";

  return (
    <div
      aria-roledescription="slide"
      className={cn(
        "min-w-0 shrink-0 grow-0",
        horizontal ? "basis-full pl-4" : "basis-full pt-4",
        className
      )}
      data-carousel-item=""
      data-slot="carousel-item"
      role="group"
      style={style}
      {...props}
    >
      <div
        className="h-full w-full"
        data-carousel-snap=""
        style={{ scrollSnapAlign: align }}
      >
        {children}
      </div>
    </div>
  );
}

interface CarouselControlProps extends React.ComponentProps<"button"> {
  direction: "next" | "previous";
}

function CarouselControl({
  className,
  direction,
  disabled,
  onClick,
  "aria-label": ariaLabel,
  ...props
}: CarouselControlProps) {
  const context = useCarousel();
  const horizontal = context.orientation === "horizontal";
  const previous = direction === "previous";
  const available = previous ? context.canScrollPrev : context.canScrollNext;
  const rotation = horizontal
    ? previous
      ? "rotate-180"
      : ""
    : previous
      ? "-rotate-90"
      : "rotate-90";

  return (
    <button
      aria-label={ariaLabel ?? (previous ? "Previous slide" : "Next slide")}
      className={cn(
        "bg-background hover:bg-accent hover:text-accent-foreground focus-visible:ring-ring/50 absolute z-10 grid size-8 place-items-center rounded-full border shadow-sm transition-colors focus-visible:ring-[3px] focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50",
        horizontal
          ? previous
            ? "top-1/2 -left-12 -translate-y-1/2"
            : "top-1/2 -right-12 -translate-y-1/2"
          : previous
            ? "-top-12 left-1/2 -translate-x-1/2"
            : "-bottom-12 left-1/2 -translate-x-1/2",
        className
      )}
      data-slot={previous ? "carousel-previous" : "carousel-next"}
      disabled={disabled ?? !available}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented) {
          return;
        }
        if (previous) {
          context.scrollPrev();
        } else {
          context.scrollNext();
        }
      }}
      type="button"
      {...props}
    >
      <svg
        aria-hidden="true"
        className={cn("size-4", rotation)}
        fill="none"
        viewBox="0 0 24 24"
      >
        <path
          d="m9 18 6-6-6-6"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
        />
      </svg>
    </button>
  );
}

function CarouselPrevious(props: Omit<CarouselControlProps, "direction">) {
  return <CarouselControl direction="previous" {...props} />;
}

function CarouselNext(props: Omit<CarouselControlProps, "direction">) {
  return <CarouselControl direction="next" {...props} />;
}

export {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
};
