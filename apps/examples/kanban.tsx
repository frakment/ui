"use client";

import {
  CalendarDays,
  CreditCard,
  GripVertical,
  MapPin,
  Plus,
} from "lucide-react";
import type { PointerEvent as ReactPointerEvent } from "react";
import {
  Fragment,
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Progress,
  ProgressLabel,
  ProgressValue,
} from "@/components/ui/progress";

export interface KanbanDeal {
  amount: number;
  avatar: string;
  closeDate: string;
  company: string;
  forecast: string;
  id: string;
  industry: string;
  initials: string;
  label: string;
  location: string;
  opportunity: string;
  probability: number;
  region: string;
}

export interface KanbanColumnData {
  colorClass: string;
  deals: KanbanDeal[];
  id: string;
  title: string;
}

interface KanbanColumnProps {
  activeDealId?: string | null;
  column: KanbanColumnData;
  dropPlaceholderSlots?: DropPlaceholderSlot[];
  onDealPointerDown?: (
    event: ReactPointerEvent<HTMLDivElement>,
    deal: KanbanDeal
  ) => void;
}

interface DropPlaceholderSlot {
  beforeDealId?: string;
  columnId: string;
  height: number;
  role: "current" | "target";
}

interface PlaceholderPosition {
  height: number;
  left: number;
  top: number;
  width: number;
}

interface GhostPosition extends PlaceholderPosition {
  delayed: boolean;
}

interface DragState {
  deal: KanbanDeal;
  height: number;
  width: number;
}

interface PointerDragSession {
  deal: KanbanDeal;
  height: number;
  isDragging: boolean;
  offsetX: number;
  offsetY: number;
  originColumnId: string | null;
  originDealId?: string;
  pointerId: number;
  startX: number;
  startY: number;
  targetColumnId: string | null;
  targetDealId?: string;
  width: number;
}

const currency = new Intl.NumberFormat("en-US", {
  currency: "USD",
  maximumFractionDigits: 0,
  style: "currency",
});

const dragThresholdPx = 5;
const dropPlaceholderDelayMs = 150;
const dropPlaceholderDurationMs = 300;
const dropSlotReleaseDelayMs = 100;
const dropPlaceholderMotionMs =
  dropPlaceholderDelayMs + dropPlaceholderDurationMs + dropSlotReleaseDelayMs;
const autoScrollEdgePx = 72;
const autoScrollMaxSpeedPx = 18;
const flipAnimationId = "kanban-flip";

const emptySlots: DropPlaceholderSlot[] = [];

function getTranslate(element: HTMLElement) {
  const transform = getComputedStyle(element).transform;

  if (!transform || transform === "none") {
    return { x: 0, y: 0 };
  }

  const matrix = new DOMMatrixReadOnly(transform);

  return { x: matrix.m41, y: matrix.m42 };
}

function getLayoutRect(element: HTMLElement): PlaceholderPosition {
  const rect = element.getBoundingClientRect();
  const { x, y } = getTranslate(element);

  return {
    height: rect.height,
    left: rect.left - x,
    top: rect.top - y,
    width: rect.width,
  };
}

function isSameRect(a: PlaceholderPosition, b: PlaceholderPosition) {
  return (
    Math.abs(a.left - b.left) < 0.5 &&
    Math.abs(a.top - b.top) < 0.5 &&
    Math.abs(a.width - b.width) < 0.5 &&
    Math.abs(a.height - b.height) < 0.5
  );
}

function measureSlotRect(
  columnId: string,
  beforeDealId: string | undefined,
  height: number
): PlaceholderPosition | null {
  const columnElement = document.querySelector<HTMLElement>(
    `[data-kanban-column="${CSS.escape(columnId)}"]`
  );
  const list = columnElement?.querySelector<HTMLElement>(
    "[data-kanban-column-list]"
  );

  if (!(columnElement && list)) {
    return null;
  }

  const slot = Array.from(
    list.querySelectorAll<HTMLElement>("[data-kanban-drop-slot]")
  ).find((candidate) => candidate.dataset.kanbanDealId === beforeDealId);

  if (slot) {
    const rect = slot.getBoundingClientRect();

    return { height, left: rect.left, top: rect.top, width: rect.width };
  }

  if (beforeDealId) {
    const card = Array.from(
      list.querySelectorAll<HTMLElement>(
        "[data-kanban-deal-id]:not([data-kanban-drop-slot])"
      )
    ).find((candidate) => candidate.dataset.kanbanDealId === beforeDealId);

    if (card) {
      const rect = getLayoutRect(card);

      return { height, left: rect.left, top: rect.top, width: rect.width };
    }
  }

  const listRect = list.getBoundingClientRect();
  const gap = Number.parseFloat(getComputedStyle(list).rowGap) || 0;

  return {
    height,
    left: listRect.left,
    top: list.childElementCount > 0 ? listRect.bottom + gap : listRect.top,
    width: listRect.width,
  };
}

function resolveDropTarget(clientX: number, clientY: number) {
  const columnElement = document
    .elementFromPoint(clientX, clientY)
    ?.closest<HTMLElement>("[data-kanban-column]");
  const columnId = columnElement?.dataset.kanbanColumn;

  if (!(columnElement && columnId)) {
    return null;
  }

  const beforeCard = Array.from(
    columnElement.querySelectorAll<HTMLElement>(
      "[data-kanban-deal-id]:not([data-kanban-drop-slot])"
    )
  ).find((card) => {
    const rect = card.getBoundingClientRect();

    return clientY < rect.top + rect.height / 2;
  });

  return { beforeDealId: beforeCard?.dataset.kanbanDealId, columnId };
}

function moveDeal(
  boardColumns: KanbanColumnData[],
  dealId: string,
  targetColumnId: string,
  targetDealId?: string
) {
  if (dealId === targetDealId) {
    return boardColumns;
  }

  const sourceColumn = boardColumns.find((column) =>
    column.deals.some((deal) => deal.id === dealId)
  );
  const movedDeal = sourceColumn?.deals.find((deal) => deal.id === dealId);

  if (!(sourceColumn && movedDeal)) {
    return boardColumns;
  }

  const nextColumns = boardColumns.map((column) =>
    column.id === sourceColumn.id
      ? {
          ...column,
          deals: column.deals.filter((deal) => deal.id !== dealId),
        }
      : column
  );
  const targetColumn = nextColumns.find(
    (column) => column.id === targetColumnId
  );

  if (!targetColumn) {
    return boardColumns;
  }

  const targetDeals = [...targetColumn.deals];
  const targetIndex = targetDealId
    ? targetDeals.findIndex((deal) => deal.id === targetDealId)
    : -1;

  targetDeals.splice(
    targetIndex === -1 ? targetDeals.length : targetIndex,
    0,
    movedDeal
  );

  return nextColumns.map((column) =>
    column.id === targetColumnId ? { ...column, deals: targetDeals } : column
  );
}

function KanbanDropPlaceholder({
  deal,
  position,
}: {
  deal: KanbanDeal;
  position: GhostPosition;
}) {
  return createPortal(
    <div
      aria-hidden="true"
      className="pointer-events-none fixed top-0 left-0 z-40 transition-[transform,width] ease-in-out motion-reduce:transition-none"
      style={{
        height: position.height,
        transform: `translate3d(${position.left}px, ${position.top}px, 0)`,
        transitionDelay: position.delayed
          ? `${dropPlaceholderDelayMs}ms`
          : "0ms",
        transitionDuration: `${dropPlaceholderDurationMs}ms`,
        width: position.width,
      }}
    >
      <KanbanDealCard columnId="" deal={deal} isPlaceholder />
    </div>,
    document.body
  );
}

function KanbanDealCard({
  columnId,
  deal,
  isDragActive = false,
  isDragPreview = false,
  isPlaceholder = false,
  onPointerDown,
}: {
  columnId: string;
  deal: KanbanDeal;
  isDragActive?: boolean;
  isDragPreview?: boolean;
  isPlaceholder?: boolean;
  onPointerDown?: (
    event: ReactPointerEvent<HTMLDivElement>,
    deal: KanbanDeal
  ) => void;
}) {
  const isDecorative = isDragPreview || isPlaceholder;

  return (
    <Card
      aria-hidden={isDecorative || undefined}
      aria-label={`${deal.company} deal`}
      className={`bg-card w-full gap-6 px-3 ring-0 ${
        isDragPreview
          ? "h-full shadow-xl"
          : isPlaceholder
            ? "h-full opacity-20 shadow-sm"
            : `touch-none select-none [-webkit-touch-callout:none] ${
                isDragActive ? "" : "cursor-grab active:cursor-grabbing"
              }`
      }`}
      data-kanban-column-id={isDecorative ? undefined : columnId}
      data-kanban-deal-id={isDecorative ? undefined : deal.id}
      onDragStart={isDecorative ? undefined : (event) => event.preventDefault()}
      onPointerDown={
        isDecorative || !onPointerDown
          ? undefined
          : (event) => onPointerDown(event, deal)
      }
      role="group"
    >
      <div className="flex w-full flex-col gap-4">
        <div className="flex items-center gap-3">
          <Avatar aria-hidden="true" className="h-9 w-9">
            <AvatarImage src={deal.avatar} />
            <AvatarFallback>{deal.initials}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{deal.company}</p>
            <p className="text-muted-foreground truncate text-xs">
              {deal.opportunity} · {deal.industry}
            </p>
          </div>
        </div>

        <Progress
          className="w-full max-w-sm text-xs"
          indicatorClassName="bg-blue-500"
          value={deal.probability}
        >
          <ProgressLabel className="text-muted-foreground text-xs font-normal">
            Win probability
          </ProgressLabel>
          <ProgressValue className="text-foreground text-xs font-normal" />
        </Progress>
      </div>

      <div className="flex w-full flex-col gap-1">
        <div className="flex w-full items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <MapPin
              aria-hidden="true"
              className="text-muted-foreground size-4 shrink-0"
            />
            <p className="truncate text-sm">{deal.location}</p>
          </div>
          <Badge className="shrink-0" variant="outline">
            {deal.region}
          </Badge>
        </div>

        <div className="flex items-center gap-2">
          <CalendarDays
            aria-hidden="true"
            className="text-muted-foreground size-4"
          />
          <p className="text-sm">{deal.closeDate}</p>
        </div>

        <div className="flex items-center gap-2">
          <CreditCard
            aria-hidden="true"
            className="text-muted-foreground size-4"
          />
          <p className="text-sm">{currency.format(deal.amount)}</p>
        </div>
      </div>

      <div className="flex w-full items-center justify-between gap-2">
        <Badge variant="outline">{deal.label}</Badge>
        <p className="text-muted-foreground truncate text-xs">
          {deal.forecast}
        </p>
      </div>
    </Card>
  );
}

const columns: KanbanColumnData[] = [
  {
    id: "qualified",
    title: "Qualified",
    colorClass: "bg-blue-500",
    deals: [
      {
        id: "northstar-health",
        company: "Northstar Health",
        opportunity: "Platform",
        industry: "Health",
        avatar: "/avatars/female-l-1.avif",
        initials: "NH",
        probability: 68,
        location: "Seattle, WA",
        region: "NA-West",
        closeDate: "Dec 18, 2026",
        amount: 58_000,
        label: "New",
        forecast: "Discovery complete",
      },
      {
        id: "fieldstone-group",
        company: "Fieldstone Group",
        opportunity: "Expansion",
        industry: "Software",
        avatar: "/avatars/female-l-2.avif",
        initials: "FG",
        probability: 56,
        location: "New York, NY",
        region: "NA-East",
        closeDate: "Jan 8, 2027",
        amount: 42_000,
        label: "Expansion",
        forecast: "Stakeholder review",
      },
      {
        id: "copperline-energy",
        company: "Copperline Energy",
        opportunity: "Monitoring",
        industry: "Renewables",
        avatar: "/avatars/male-r.avif",
        initials: "CE",
        probability: 43,
        location: "Chicago, IL",
        region: "NA-Central",
        closeDate: "Jan 22, 2027",
        amount: 37_500,
        label: "Needs demo",
        forecast: "Demo booked",
      },
    ],
  },
  {
    id: "proposal",
    title: "Proposal",
    colorClass: "bg-amber-500",
    deals: [
      {
        id: "veridian-systems",
        company: "Veridian Systems",
        opportunity: "Subscription",
        industry: "SaaS",
        avatar: "/avatars/male-l.avif",
        initials: "VS",
        probability: 72,
        location: "Austin, TX",
        region: "NA-Central",
        closeDate: "Dec 21, 2026",
        amount: 84_500,
        label: "Proposal sent",
        forecast: "Awaiting feedback",
      },
      {
        id: "atlas-logistics",
        company: "Atlas Logistics",
        opportunity: "Fleet suite",
        industry: "Logistics",
        avatar: "/avatars/female-l-3.avif",
        initials: "AL",
        probability: 64,
        location: "Toronto, ON",
        region: "NA-East",
        closeDate: "Jan 12, 2027",
        amount: 69_000,
        label: "In review",
        forecast: "Legal review",
      },
      {
        id: "pine-and-peak",
        company: "Pine & Peak",
        opportunity: "Migration",
        industry: "Retail",
        avatar: "/avatars/male-r.avif",
        initials: "PP",
        probability: 61,
        location: "Vancouver, BC",
        region: "NA-West",
        closeDate: "Jan 19, 2027",
        amount: 53_000,
        label: "Technical review",
        forecast: "Security questionnaire",
      },
    ],
  },
  {
    id: "negotiation",
    title: "Negotiation",
    colorClass: "bg-violet-500",
    deals: [
      {
        id: "meridian-labs",
        company: "Meridian Labs",
        opportunity: "Research",
        industry: "Biotech",
        avatar: "/avatars/male-r.avif",
        initials: "ML",
        probability: 81,
        location: "Boston, MA",
        region: "NA-East",
        closeDate: "Dec 16, 2026",
        amount: 128_000,
        label: "Negotiation",
        forecast: "Decision pending",
      },
      {
        id: "juniper-and-co",
        company: "Juniper & Co.",
        opportunity: "Store upgrade",
        industry: "Retail",
        avatar: "/avatars/female-l-1.avif",
        initials: "JC",
        probability: 74,
        location: "Portland, OR",
        region: "NA-West",
        closeDate: "Jan 4, 2027",
        amount: 96_000,
        label: "Follow-up",
        forecast: "Verbal approval",
      },
      {
        id: "harborview-finance",
        company: "Harborview Finance",
        opportunity: "Risk analytics",
        industry: "Finance",
        avatar: "/avatars/male-l.avif",
        initials: "HF",
        probability: 88,
        location: "Miami, FL",
        region: "NA-East",
        closeDate: "Dec 28, 2026",
        amount: 174_000,
        label: "Final terms",
        forecast: "Procurement approved",
      },
    ],
  },
];

export const KanbanColumn = memo(function KanbanColumn({
  activeDealId,
  column,
  dropPlaceholderSlots = emptySlots,
  onDealPointerDown,
}: KanbanColumnProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const previousCardPositionsRef = useRef(
    new Map<string, { left: number; top: number }>()
  );
  const total = column.deals.reduce((sum, deal) => sum + deal.amount, 0);
  const headingId = `kanban-column-${column.id}`;
  const isDragActive = Boolean(activeDealId);
  const visibleDeals = column.deals.filter((deal) => deal.id !== activeDealId);
  const columnDropPlaceholderSlots = dropPlaceholderSlots.filter(
    (slot) => slot.columnId === column.id
  );
  const dropPlaceholderLayoutKey = columnDropPlaceholderSlots
    .map(
      (slot) =>
        `${slot.role}:${slot.columnId}:${slot.beforeDealId ?? ""}:${slot.height}`
    )
    .join("|");

  useEffect(() => {
    const previousPositions = previousCardPositionsRef.current;
    const reset = () => previousCardPositionsRef.current.clear();

    window.addEventListener("resize", reset);

    return () => {
      window.removeEventListener("resize", reset);
      previousPositions.clear();
    };
  }, []);

  useLayoutEffect(() => {
    const list = listRef.current;

    if (!list) {
      return;
    }

    const cards = Array.from(
      list.querySelectorAll<HTMLElement>(
        "[data-kanban-deal-id]:not([data-kanban-drop-slot])"
      )
    );

    const inFlightOffsets = cards.map((card) => getTranslate(card));

    for (const card of cards) {
      for (const animation of card.getAnimations()) {
        if (animation.id === flipAnimationId) {
          animation.cancel();
        }
      }
    }

    const listRect = list.getBoundingClientRect();
    const nextPositions = new Map<string, { left: number; top: number }>();
    const moves: { card: HTMLElement; x: number; y: number }[] = [];

    cards.forEach((card, index) => {
      const dealId = card.dataset.kanbanDealId;

      if (!dealId) {
        return;
      }

      const rect = card.getBoundingClientRect();
      const left = rect.left - listRect.left;
      const top = rect.top - listRect.top;
      const previous = previousCardPositionsRef.current.get(dealId);

      if (previous) {
        const x = previous.left - left + inFlightOffsets[index].x;
        const y = previous.top - top + inFlightOffsets[index].y;

        if (Math.abs(x) > 1 || Math.abs(y) > 1) {
          moves.push({ card, x, y });
        }
      }

      nextPositions.set(dealId, { left, top });
    });

    previousCardPositionsRef.current = nextPositions;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    for (const { card, x, y } of moves) {
      const animation = card.animate(
        [
          { transform: `translate(${x}px, ${y}px)` },
          { transform: "translate(0, 0)" },
        ],
        {
          duration: dropPlaceholderDurationMs,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        }
      );

      animation.id = flipAnimationId;
    }
  }, [activeDealId, column.deals, dropPlaceholderLayoutKey]);

  return (
    <section
      aria-labelledby={headingId}
      className="min-w-0"
      data-kanban-column={column.id}
    >
      <Card className="bg-muted flex h-full w-full flex-col gap-1.5 px-1 py-1 ring-0">
        <CardContent className="flex w-full items-center justify-between px-1 pt-2 pb-1">
          <div className="flex items-center gap-2">
            <GripVertical
              aria-hidden="true"
              className="text-muted-foreground size-4"
            />
            <div className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className={`size-1.5 rounded-full ${column.colorClass}`}
              />
              <h2 className="text-sm font-medium" id={headingId}>
                {column.title}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <p className="text-muted-foreground text-xs">
              {currency.format(total)}
            </p>
            <Plus aria-hidden="true" className="size-4" />
          </div>
        </CardContent>

        <div
          className="flex flex-col gap-1"
          data-kanban-column-list={column.id}
          ref={listRef}
        >
          {visibleDeals.map((deal) => (
            <Fragment key={deal.id}>
              {columnDropPlaceholderSlots
                .filter((slot) => slot.beforeDealId === deal.id)
                .map((slot) => (
                  <div
                    aria-hidden="true"
                    className="shrink-0 rounded-xl"
                    data-kanban-column-id={column.id}
                    data-kanban-deal-id={deal.id}
                    data-kanban-drop-slot=""
                    data-kanban-drop-slot-role={slot.role}
                    key={slot.role}
                    style={{ height: slot.height }}
                  />
                ))}
              <KanbanDealCard
                columnId={column.id}
                deal={deal}
                isDragActive={isDragActive}
                onPointerDown={onDealPointerDown}
              />
            </Fragment>
          ))}
          {columnDropPlaceholderSlots
            .filter((slot) => !slot.beforeDealId)
            .map((slot) => (
              <div
                aria-hidden="true"
                className="shrink-0 rounded-xl"
                data-kanban-column-id={column.id}
                data-kanban-drop-slot=""
                data-kanban-drop-slot-role={slot.role}
                key={slot.role}
                style={{ height: slot.height }}
              />
            ))}
        </div>
      </Card>
    </section>
  );
});

export function Kanban() {
  const [boardColumns, setBoardColumns] = useState(columns);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [placeholder, setPlaceholder] = useState<GhostPosition | null>(null);
  const [dropPlaceholderSlots, setDropPlaceholderSlots] =
    useState<DropPlaceholderSlot[]>(emptySlots);

  const boardColumnsRef = useRef(boardColumns);
  const dragSessionRef = useRef<PointerDragSession | null>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const previewRef = useRef<HTMLDivElement | null>(null);
  const dropSlotStartTimerRef = useRef<number | null>(null);
  const dropSlotFinishTimerRef = useRef<number | null>(null);

  const isDragging = drag !== null;
  const activeDealId = drag?.deal.id ?? null;

  useLayoutEffect(() => {
    boardColumnsRef.current = boardColumns;
  }, [boardColumns]);

  const clearSlotTimers = useCallback(() => {
    if (dropSlotStartTimerRef.current !== null) {
      window.clearTimeout(dropSlotStartTimerRef.current);
      dropSlotStartTimerRef.current = null;
    }

    if (dropSlotFinishTimerRef.current !== null) {
      window.clearTimeout(dropSlotFinishTimerRef.current);
      dropSlotFinishTimerRef.current = null;
    }
  }, []);

  const clearDragState = useCallback(() => {
    clearSlotTimers();
    dragSessionRef.current = null;
    setDrag(null);
    setDropPlaceholderSlots((slots) => (slots.length > 0 ? emptySlots : slots));
    setPlaceholder(null);
  }, [clearSlotTimers]);

  const applyPreviewPosition = useCallback(() => {
    const node = previewRef.current;
    const session = dragSessionRef.current;

    if (!(node && session)) {
      return;
    }

    node.style.transform = `translate3d(${pointerRef.current.x - session.offsetX}px, ${pointerRef.current.y - session.offsetY}px, 0)`;
  }, []);

  const setPreviewNode = useCallback(
    (node: HTMLDivElement | null) => {
      previewRef.current = node;

      if (node) {
        applyPreviewPosition();
      }
    },
    [applyPreviewPosition]
  );

  const syncPlaceholder = useCallback((delayed: boolean) => {
    const session = dragSessionRef.current;

    if (!(session?.isDragging && session.targetColumnId)) {
      return;
    }

    const rect = measureSlotRect(
      session.targetColumnId,
      session.targetDealId,
      session.height
    );

    if (!rect) {
      return;
    }

    setPlaceholder((current) =>
      current && isSameRect(current, rect) ? current : { ...rect, delayed }
    );
  }, []);

  const handleDealPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>, deal: KanbanDeal) => {
      if (!event.isPrimary || event.button !== 0) {
        return;
      }

      if (dragSessionRef.current) {
        clearDragState();
      }

      const cardRect = event.currentTarget.getBoundingClientRect();
      const sourceColumn = boardColumnsRef.current.find((column) =>
        column.deals.some((columnDeal) => columnDeal.id === deal.id)
      );
      const dealIndex =
        sourceColumn?.deals.findIndex(
          (columnDeal) => columnDeal.id === deal.id
        ) ?? -1;
      const nextDeal = sourceColumn?.deals[dealIndex + 1];

      event.preventDefault();
      pointerRef.current = { x: event.clientX, y: event.clientY };
      dragSessionRef.current = {
        deal,
        height: cardRect.height,
        isDragging: false,
        offsetX: event.clientX - cardRect.left,
        offsetY: event.clientY - cardRect.top,
        originColumnId: sourceColumn?.id ?? null,
        originDealId: nextDeal?.id,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        targetColumnId: sourceColumn?.id ?? null,
        targetDealId: nextDeal?.id,
        width: cardRect.width,
      };
    },
    [clearDragState]
  );

  useLayoutEffect(() => {
    if (drag) {
      syncPlaceholder(false);
    }
  }, [boardColumns, drag, dropPlaceholderSlots, syncPlaceholder]);

  useEffect(() => {
    if (!isDragging) {
      return;
    }

    const { cursor, userSelect } = document.body.style;

    document.body.style.cursor = "grabbing";
    document.body.style.userSelect = "none";

    return () => {
      document.body.style.cursor = cursor;
      document.body.style.userSelect = userSelect;
    };
  }, [isDragging]);

  useEffect(() => {
    if (!isDragging) {
      return;
    }

    let frame = 0;

    function tick() {
      const { y } = pointerRef.current;
      const bottomEdge = window.innerHeight - autoScrollEdgePx;
      let delta = 0;

      if (y < autoScrollEdgePx) {
        delta =
          -Math.min(1, (autoScrollEdgePx - y) / autoScrollEdgePx) *
          autoScrollMaxSpeedPx;
      } else if (y > bottomEdge) {
        delta =
          Math.min(1, (y - bottomEdge) / autoScrollEdgePx) *
          autoScrollMaxSpeedPx;
      }

      if (delta !== 0) {
        window.scrollBy(0, delta);
      }

      frame = window.requestAnimationFrame(tick);
    }

    frame = window.requestAnimationFrame(tick);

    return () => window.cancelAnimationFrame(frame);
  }, [isDragging]);

  useEffect(() => {
    function scheduleDropSlot(
      session: PointerDragSession,
      columnId: string,
      beforeDealId?: string
    ) {
      const targetChanged =
        session.targetColumnId !== columnId ||
        session.targetDealId !== beforeDealId;

      if (!targetChanged) {
        return false;
      }

      session.targetColumnId = columnId;
      session.targetDealId = beforeDealId;
      clearSlotTimers();

      const targetSlot = {
        beforeDealId,
        columnId,
        height: session.height,
        role: "target" as const,
      };
      const isStale = () =>
        dragSessionRef.current !== session ||
        session.targetColumnId !== columnId ||
        session.targetDealId !== beforeDealId;

      dropSlotStartTimerRef.current = window.setTimeout(() => {
        dropSlotStartTimerRef.current = null;

        if (isStale()) {
          return;
        }

        setDropPlaceholderSlots((currentSlots) => {
          const currentSlot = currentSlots.find(
            (slot) => slot.role === "current"
          );

          if (
            currentSlot?.columnId === targetSlot.columnId &&
            currentSlot.beforeDealId === targetSlot.beforeDealId
          ) {
            return currentSlots.length === 1 ? currentSlots : [currentSlot];
          }

          return currentSlot ? [currentSlot, targetSlot] : [targetSlot];
        });
      }, dropPlaceholderDelayMs);

      dropSlotFinishTimerRef.current = window.setTimeout(() => {
        dropSlotFinishTimerRef.current = null;

        if (isStale()) {
          return;
        }

        setDropPlaceholderSlots((currentSlots) => {
          const target = currentSlots.find(
            (slot) =>
              slot.role === "target" &&
              slot.columnId === columnId &&
              slot.beforeDealId === beforeDealId
          );

          return target ? [{ ...target, role: "current" }] : currentSlots;
        });
      }, dropPlaceholderMotionMs);

      return true;
    }

    function updateDropTarget(
      session: PointerDragSession,
      clientX: number,
      clientY: number
    ) {
      const target = resolveDropTarget(clientX, clientY);
      const targetChanged = target
        ? scheduleDropSlot(session, target.columnId, target.beforeDealId)
        : false;

      syncPlaceholder(targetChanged);
    }

    function cancelDrag() {
      const session = dragSessionRef.current;

      if (!session) {
        return;
      }

      if (session.isDragging) {
        setAnnouncement(`Cancelled moving ${session.deal.company}.`);
      }

      clearDragState();
    }

    function handlePointerMove(event: PointerEvent) {
      const session = dragSessionRef.current;

      if (!session || session.pointerId !== event.pointerId) {
        return;
      }

      if (event.pointerType === "mouse" && event.buttons === 0) {
        cancelDrag();
        return;
      }

      pointerRef.current = { x: event.clientX, y: event.clientY };

      if (!session.isDragging) {
        const distance = Math.hypot(
          event.clientX - session.startX,
          event.clientY - session.startY
        );

        if (distance < dragThresholdPx) {
          return;
        }

        session.isDragging = true;
        setDrag({
          deal: session.deal,
          height: session.height,
          width: session.width,
        });

        if (session.targetColumnId) {
          setDropPlaceholderSlots([
            {
              beforeDealId: session.targetDealId,
              columnId: session.targetColumnId,
              height: session.height,
              role: "current",
            },
          ]);
        }

        setAnnouncement(`Picked up ${session.deal.company}.`);
        return;
      }

      applyPreviewPosition();
      updateDropTarget(session, event.clientX, event.clientY);
    }

    function finishPointerDrag(event: PointerEvent, shouldDrop: boolean) {
      const session = dragSessionRef.current;

      if (!session || session.pointerId !== event.pointerId) {
        return;
      }

      if (!session.isDragging) {
        clearDragState();
        return;
      }

      if (!shouldDrop) {
        cancelDrag();
        return;
      }

      const { targetColumnId, targetDealId } = session;
      const targetColumn = boardColumnsRef.current.find(
        (column) => column.id === targetColumnId
      );
      const isSamePlace =
        targetColumnId === session.originColumnId &&
        targetDealId === session.originDealId;

      if (targetColumn && !isSamePlace) {
        setBoardColumns((currentColumns) =>
          moveDeal(
            currentColumns,
            session.deal.id,
            targetColumn.id,
            targetDealId
          )
        );
        setAnnouncement(
          `Moved ${session.deal.company} to ${targetColumn.title}.`
        );
      } else if (isSamePlace) {
        setAnnouncement(
          `${session.deal.company} returned to its original position.`
        );
      }

      clearDragState();
    }

    function handlePointerUp(event: PointerEvent) {
      finishPointerDrag(event, true);
    }

    function handlePointerCancel(event: PointerEvent) {
      finishPointerDrag(event, false);
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        cancelDrag();
      }
    }

    function handleViewportChange() {
      const session = dragSessionRef.current;

      if (session?.isDragging) {
        updateDropTarget(session, pointerRef.current.x, pointerRef.current.y);
      }
    }

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerCancel);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("blur", cancelDrag);
    window.addEventListener("scroll", handleViewportChange, true);
    window.addEventListener("resize", handleViewportChange);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerCancel);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("blur", cancelDrag);
      window.removeEventListener("scroll", handleViewportChange, true);
      window.removeEventListener("resize", handleViewportChange);
      clearSlotTimers();
    };
  }, [applyPreviewPosition, clearDragState, clearSlotTimers, syncPlaceholder]);

  return (
    <section
      aria-label="Sales pipeline"
      className="grid grid-cols-1 gap-1 md:grid-cols-2 xl:grid-cols-3"
    >
      {boardColumns.map((column) => (
        <KanbanColumn
          activeDealId={activeDealId}
          column={column}
          dropPlaceholderSlots={dropPlaceholderSlots}
          key={column.id}
          onDealPointerDown={handleDealPointerDown}
        />
      ))}
      {drag && placeholder && (
        <KanbanDropPlaceholder deal={drag.deal} position={placeholder} />
      )}
      {drag &&
        createPortal(
          <div
            aria-hidden="true"
            className="pointer-events-none fixed top-0 left-0 z-50 will-change-transform"
            ref={setPreviewNode}
            style={{ height: drag.height, width: drag.width }}
          >
            <KanbanDealCard columnId="" deal={drag.deal} isDragPreview />
          </div>,
          document.body
        )}
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </section>
  );
}
