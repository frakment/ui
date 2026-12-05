"use client";

import * as React from "react";

import { parseMotion, useReducedMotion } from "@/lib/motion";

type ChartDatum = Record<string, unknown>;
type DataKey<T = ChartDatum> =
  | keyof T
  | string
  | number
  | ((datum: T, index: number) => unknown);
type ChartFamily =
  | "area"
  | "bar"
  | "composed"
  | "funnel"
  | "line"
  | "pie"
  | "radar"
  | "radialBar"
  | "sankey"
  | "scatter"
  | "sunburst"
  | "treemap";
type AxisDomain = [number | string, number | string];
interface ChartMargin {
  bottom: number;
  left: number;
  right: number;
  top: number;
}

interface Point {
  index: number;
  value: number;
  x: number;
  y: number;
}

interface ChartConfigItem {
  color?: string;
  icon?: React.ComponentType<{ className?: string }>;
  label?: React.ReactNode;
}

type ChartConfig = Record<string, ChartConfigItem>;

interface SeriesDefinition {
  data: ChartDatum[];
  index: number;
  props: Record<string, unknown>;
  type:
    | "Area"
    | "Bar"
    | "Funnel"
    | "Line"
    | "Pie"
    | "Radar"
    | "RadialBar"
    | "Scatter";
}

interface TooltipValue {
  color: string;
  dataKey: string;
  name: React.ReactNode;
  payload: ChartDatum;
  unit?: string;
  value: unknown;
}

interface ActiveTooltip {
  index: number;
  label: unknown;
  payload: TooltipValue[];
  x: number;
  y: number;
}

interface ChartContextValue {
  activeTooltip: ActiveTooltip | null;
  animationDuration: number;
  animationEasing: string | undefined;
  animationProgress: number;
  brushRange: [number, number];
  chartData: ChartDatum[];
  chartFamily: ChartFamily;
  height: number;
  hiddenSeries: string[];
  margin: ChartMargin;
  plot: { height: number; width: number; x: number; y: number };
  reducedMotion: boolean;
  rootProps: Record<string, unknown>;
  series: SeriesDefinition[];
  setActiveTooltip: (active: ActiveTooltip | null) => void;
  setBrushRange: (range: [number, number]) => void;
  setHiddenSeries: React.Dispatch<React.SetStateAction<string[]>>;
  width: number;
  x: (value: unknown, index: number) => number;
  xAxis: Record<string, unknown>;
  y: (value: unknown) => number;
  yAxis: Record<string, unknown>;
  yDomain: [number, number];
  zAxis: Record<string, unknown>;
}

const ChartContext = React.createContext<ChartContextValue | null>(null);
const ChartConfigContext = React.createContext<ChartConfig>({});
const chartSyncListeners = new Map<string, Set<(index: number) => void>>();

function useChartContext(component: string): ChartContextValue {
  const context = React.useContext(ChartContext);
  if (!context) {
    throw new Error(`${component} must be used within a chart component.`);
  }
  return context;
}

function getAnimationProgress(
  chart: ChartContextValue,
  props?: Record<string, unknown>
): number {
  if (
    chart.reducedMotion ||
    chart.rootProps.isAnimationActive === false ||
    props?.isAnimationActive === false
  ) {
    return 1;
  }
  const duration =
    typeof props?.animationDuration === "number" && props.animationDuration > 0
      ? props.animationDuration
      : chart.animationDuration;
  const elapsed = chart.animationProgress * chart.animationDuration;
  const progress = Math.min(1, elapsed / duration);
  if (progress <= 0 || progress >= 1) {
    return progress <= 0 ? 0 : 1;
  }
  const easing =
    typeof props?.animationEasing === "string"
      ? props.animationEasing
      : chart.animationEasing;
  if (easing) {
    const presets: Record<string, [number, number, number, number]> = {
      ease: [0.25, 0.1, 0.25, 1],
      "ease-in": [0.42, 0, 1, 1],
      "ease-in-out": [0.42, 0, 0.58, 1],
      "ease-out": [0, 0, 0.58, 1],
      linear: [0, 0, 1, 1],
    };
    const custom = easing.match(
      /^cubic-bezier\(\s*(-?\d*\.?\d+)\s*,\s*(-?\d*\.?\d+)\s*,\s*(-?\d*\.?\d+)\s*,\s*(-?\d*\.?\d+)\s*\)$/u
    );
    const curve =
      presets[easing] ??
      (custom
        ? (custom.slice(1).map(Number) as [number, number, number, number])
        : undefined);
    if (curve) {
      const [x1, y1, x2, y2] = curve;
      const sample = (time: number, first: number, second: number) => {
        const inverse = 1 - time;
        return (
          3 * inverse ** 2 * time * first +
          3 * inverse * time ** 2 * second +
          time ** 3
        );
      };
      let lower = 0;
      let upper = 1;
      for (let index = 0; index < 24; index += 1) {
        const middle = (lower + upper) / 2;
        if (sample(middle, x1, x2) < progress) {
          lower = middle;
        } else {
          upper = middle;
        }
      }
      return sample((lower + upper) / 2, y1, y2);
    }
    return progress;
  }
  return progress < 0.5 ? 4 * progress ** 3 : 1 - (-2 * progress + 2) ** 3 / 2;
}

function getDataValue<T extends ChartDatum>(
  datum: T,
  dataKey: DataKey<T> | undefined,
  index = 0
): unknown {
  if (typeof dataKey === "function") {
    return dataKey(datum, index);
  }
  if (typeof dataKey === "number") {
    return Array.isArray(datum) ? datum[dataKey] : undefined;
  }
  if (typeof dataKey !== "string") {
    return undefined;
  }
  return dataKey.split(".").reduce<unknown>((value, key) => {
    if (value === null || typeof value !== "object") {
      return;
    }
    return (value as Record<string, unknown>)[key];
  }, datum);
}

function asNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  if (Array.isArray(value)) {
    const values = value
      .map(asNumber)
      .filter((item): item is number => item !== undefined);
    return values.length ? values.at(-1) : undefined;
  }
  return undefined;
}

function isDataKey(value: unknown): value is DataKey {
  return (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "function"
  );
}

function getNumericDomain(
  values: number[],
  domain?: AxisDomain
): [number, number] {
  const { max, min } = values.reduce(
    (result, value) => ({
      max: Math.max(result.max, value),
      min: Math.min(result.min, value),
    }),
    { max: Number.NEGATIVE_INFINITY, min: Number.POSITIVE_INFINITY }
  );
  const resolvedDataMin = Number.isFinite(min) ? min : 0;
  const resolvedDataMax = Number.isFinite(max) ? max : 1;
  const resolvedMin =
    typeof domain?.[0] === "number" ? domain[0] : Math.min(0, resolvedDataMin);
  const resolvedMax =
    typeof domain?.[1] === "number" ? domain[1] : Math.max(0, resolvedDataMax);
  if (resolvedMin === resolvedMax) {
    return [resolvedMin - 1, resolvedMax + 1];
  }
  return [resolvedMin, resolvedMax];
}

function getTickValues(domain: [number, number], count = 5): number[] {
  const [min, max] = domain;
  const size = Math.max(2, Math.floor(count));
  const step = (max - min) / (size - 1);
  return Array.from({ length: size }, (_, index) => min + step * index);
}

function getPercent(value: number | string | undefined, total: number): number {
  if (typeof value === "number") {
    return value;
  }
  if (typeof value === "string" && value.endsWith("%")) {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? (parsed / 100) * total : 0;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function getPoint(
  cx: number,
  cy: number,
  radius: number,
  angle: number
): { x: number; y: number } {
  const radians = (angle * Math.PI) / 180;
  return {
    x: cx + Math.cos(radians) * radius,
    y: cy + Math.sin(radians) * radius,
  };
}

function getArcPath(
  cx: number,
  cy: number,
  innerRadius: number,
  outerRadius: number,
  startAngle: number,
  endAngle: number
): string {
  const start = getPoint(cx, cy, outerRadius, startAngle);
  const end = getPoint(cx, cy, outerRadius, endAngle);
  const innerEnd = getPoint(cx, cy, innerRadius, endAngle);
  const innerStart = getPoint(cx, cy, innerRadius, startAngle);
  const largeArc = Math.abs(endAngle - startAngle) > 180 ? 1 : 0;
  const sweep = endAngle >= startAngle ? 1 : 0;
  if (Math.abs(endAngle - startAngle) >= 359.999) {
    const midAngle = startAngle + (endAngle - startAngle) / 2;
    const outerMid = getPoint(cx, cy, outerRadius, midAngle);
    const innerMid = getPoint(cx, cy, innerRadius, midAngle);
    return [
      `M ${start.x} ${start.y}`,
      `A ${outerRadius} ${outerRadius} 0 1 ${sweep} ${outerMid.x} ${outerMid.y}`,
      `A ${outerRadius} ${outerRadius} 0 1 ${sweep} ${end.x} ${end.y}`,
      `L ${innerEnd.x} ${innerEnd.y}`,
      `A ${innerRadius} ${innerRadius} 0 1 ${1 - sweep} ${innerMid.x} ${innerMid.y}`,
      `A ${innerRadius} ${innerRadius} 0 1 ${1 - sweep} ${innerStart.x} ${innerStart.y}`,
      "Z",
    ].join(" ");
  }
  return [
    `M ${start.x} ${start.y}`,
    `A ${outerRadius} ${outerRadius} 0 ${largeArc} ${sweep} ${end.x} ${end.y}`,
    `L ${innerEnd.x} ${innerEnd.y}`,
    `A ${innerRadius} ${innerRadius} 0 ${largeArc} ${1 - sweep} ${innerStart.x} ${innerStart.y}`,
    "Z",
  ].join(" ");
}

function getValueLabel(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }
  if (typeof value === "string" || typeof value === "number") {
    return String(value);
  }
  return "";
}

function isElementOfType(
  child: React.ReactNode,
  component: React.ElementType
): child is React.ReactElement<Record<string, unknown>> {
  return React.isValidElement(child) && child.type === component;
}

function chartColor(
  props: Record<string, unknown>,
  index: number,
  fallback = "var(--chart-1)"
): string {
  const configured =
    props.fill ??
    props.stroke ??
    (typeof props.dataKey === "string"
      ? `var(--color-${props.dataKey})`
      : undefined);
  return typeof configured === "string"
    ? configured
    : `var(--chart-${(index % 5) + 1}, ${fallback})`;
}

interface ChartContainerProps
  extends Omit<React.ComponentProps<"div">, "color"> {
  accessibilityLayer?: boolean;
  config: ChartConfig;
}

function ChartContainer({
  accessibilityLayer = true,
  children,
  config,
  id,
  style,
  ...props
}: ChartContainerProps) {
  const generatedId = React.useId().replace(/:/g, "");
  const cssVariables: React.CSSProperties & {
    [key: `--color-${string}`]: string;
  } = {};
  for (const [key, value] of Object.entries(config)) {
    if (value.color) {
      cssVariables[`--color-${key}`] = value.color;
    }
  }
  return (
    <ChartConfigContext.Provider value={config}>
      <div
        data-chart={id ?? generatedId}
        data-slot="chart"
        role={accessibilityLayer ? "group" : undefined}
        style={{ ...cssVariables, position: "relative", ...style }}
        {...props}
      >
        {children}
      </div>
    </ChartConfigContext.Provider>
  );
}

interface ChartTooltipContentProps extends React.ComponentProps<"div"> {
  active?: boolean;
  indicator?: "dot" | "line" | "dashed";
  label?: unknown;
  labelFormatter?: (label: unknown, payload: TooltipValue[]) => React.ReactNode;
  nameKey?: string;
  payload?: TooltipValue[];
  separator?: React.ReactNode;
  valueFormatter?: (value: unknown, name: React.ReactNode) => React.ReactNode;
}

function ChartTooltipContent({
  active,
  className,
  indicator = "dot",
  label,
  labelFormatter,
  nameKey,
  payload = [],
  separator = ": ",
  valueFormatter,
  ...props
}: ChartTooltipContentProps) {
  const config = React.useContext(ChartConfigContext);
  if (active === false || payload.length === 0) {
    return null;
  }
  const formattedLabel = labelFormatter
    ? labelFormatter(label, payload)
    : getValueLabel(label);
  return (
    <div
      className={[
        "grid min-w-32 gap-2 rounded-lg border bg-background px-3 py-2 text-xs text-foreground shadow-xl",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      data-slot="chart-tooltip"
      role="tooltip"
      {...props}
    >
      {formattedLabel !== null && formattedLabel !== undefined && (
        <div className="font-medium">{formattedLabel}</div>
      )}
      <div className="grid gap-1.5">
        {payload.map((item, index) => {
          const itemConfig =
            (nameKey ? config[nameKey] : undefined) ?? config[item.dataKey];
          const name = itemConfig?.label ?? item.name;
          const value = valueFormatter
            ? valueFormatter(item.value, name)
            : `${getValueLabel(item.value)}${item.unit ?? ""}`;
          return (
            <div
              className="flex items-center gap-2"
              key={`${item.dataKey}-${index}`}
            >
              <span
                aria-hidden="true"
                className={`shrink-0 rounded-[2px] ${
                  indicator === "line"
                    ? "h-0.5 w-3"
                    : indicator === "dashed"
                      ? "h-0.5 w-3 border-t border-dashed"
                      : "size-2"
                }`}
                style={{ backgroundColor: item.color }}
              />
              <span className="text-muted-foreground min-w-0 flex-1">
                {name}
              </span>
              {separator}
              <span className="font-mono font-medium tabular-nums">
                {value}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface ChartLegendContentProps extends React.ComponentProps<"div"> {
  payload?: Array<{ color: string; dataKey: string; value: React.ReactNode }>;
}

function ChartLegendContent({
  className,
  payload = [],
  ...props
}: ChartLegendContentProps) {
  const config = React.useContext(ChartConfigContext);
  const chart = React.useContext(ChartContext);
  return (
    <div
      className={[
        "flex flex-wrap items-center justify-center gap-x-4 gap-y-2",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      data-slot="chart-legend"
      {...props}
    >
      {payload.map((item) => {
        const itemConfig = config[item.dataKey];
        const Icon = itemConfig?.icon;
        return (
          <button
            aria-pressed={!chart?.hiddenSeries.includes(item.dataKey)}
            className="flex items-center gap-1.5 text-xs disabled:cursor-default"
            data-hidden={
              chart?.hiddenSeries.includes(item.dataKey) || undefined
            }
            key={item.dataKey}
            onClick={() => {
              chart?.setHiddenSeries((current) =>
                current.includes(item.dataKey)
                  ? current.filter((key) => key !== item.dataKey)
                  : [...current, item.dataKey]
              );
            }}
            type="button"
          >
            {Icon ? (
              <Icon className="size-3" />
            ) : (
              <span
                aria-hidden="true"
                className="size-2 rounded-[2px]"
                style={{ backgroundColor: item.color }}
              />
            )}
            <span>{itemConfig?.label ?? item.value}</span>
          </button>
        );
      })}
    </div>
  );
}

function useMeasuredSize(
  ref: React.RefObject<HTMLElement | null>,
  fallback: { height: number; width: number },
  responsive: boolean
): { height: number; width: number } {
  const [size, setSize] = React.useState(fallback);
  React.useEffect(() => {
    if (!(responsive && ref.current) || typeof ResizeObserver === "undefined") {
      return;
    }
    const element = ref.current;
    const update = () => {
      const bounds = element.getBoundingClientRect();
      const width = Math.round(bounds.width);
      const height = Math.round(bounds.height);
      if (width > 0 && height > 0) {
        setSize((current) =>
          current.width === width && current.height === height
            ? current
            : { height, width }
        );
      }
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, responsive]);
  return size;
}

interface CartesianChartProps
  extends Omit<React.ComponentProps<"div">, "width" | "height"> {
  accessibilityLayer?: boolean;
  animationDuration?: number;
  barCategoryGap?: number | string;
  barGap?: number | string;
  barSize?: number | string;
  data?: readonly ChartDatum[];
  desc?: string;
  height?: number | string;
  id?: string;
  isAnimationActive?: boolean;
  margin?: Partial<ChartMargin>;
  maxBarSize?: number;
  motion?: string;
  responsive?: boolean;
  stackOffset?: "expand" | "none";
  syncId?: string;
  type?: "linear" | "monotone" | "step" | "stepAfter" | "stepBefore";
  width?: number | string;
}

type ChartFrameProps = Omit<CartesianChartProps, "type"> & {
  chartFamily: ChartFamily;
  type?: CartesianChartProps["type"] | "flat" | "nest";
};

function getChildProps(
  children: React.ReactNode,
  component: React.ElementType
): Record<string, unknown> {
  const child = React.Children.toArray(children).find((item) =>
    isElementOfType(item, component)
  );
  return isElementOfType(child, component) ? child.props : {};
}

function getSeries(
  children: React.ReactNode,
  data: ChartDatum[]
): SeriesDefinition[] {
  const accepted = [Area, Bar, Funnel, Line, Pie, Radar, RadialBar, Scatter];
  return React.Children.toArray(children).flatMap((child, index) => {
    if (!React.isValidElement<Record<string, unknown>>(child)) {
      return [];
    }
    const type = accepted.find((component) => child.type === component);
    if (!type) {
      return [];
    }
    const seriesData = Array.isArray(child.props.data)
      ? (child.props.data as ChartDatum[])
      : data;
    return [
      {
        data: seriesData,
        index,
        props: child.props,
        type: type.displayName as SeriesDefinition["type"],
      },
    ];
  });
}

function ChartFrame({
  accessibilityLayer = true,
  children,
  className,
  data: dataProp,
  desc,
  height: heightProp = "100%",
  id,
  margin: marginProp,
  motion,
  responsive = true,
  stackOffset = "none",
  syncId,
  style,
  width: widthProp = "100%",
  ...props
}: ChartFrameProps) {
  const { chartFamily, ...containerProps } = props as ChartFrameProps;
  const containerRef = React.useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();
  const parsedMotion = React.useMemo(() => parseMotion(motion), [motion]);
  const rootAnimationDuration =
    parsedMotion && !parsedMotion.disabled
      ? parsedMotion.duration
      : typeof props.animationDuration === "number" &&
          props.animationDuration > 0
        ? props.animationDuration
        : 1200;
  const reducedMotion =
    prefersReducedMotion ||
    parsedMotion?.disabled === true ||
    parsedMotion?.duration === 0;
  const fallbackSize = {
    height: typeof heightProp === "number" ? heightProp : 320,
    width: typeof widthProp === "number" ? widthProp : 640,
  };
  const measured = useMeasuredSize(containerRef, fallbackSize, responsive);
  const width = typeof widthProp === "number" ? widthProp : measured.width;
  const height = typeof heightProp === "number" ? heightProp : measured.height;
  const sourceData = React.useMemo(
    () => (dataProp ? Array.from(dataProp) : []),
    [dataProp]
  );
  const series = React.useMemo(
    () => getSeries(children, sourceData),
    [children, sourceData]
  );
  const chartData = sourceData.length ? sourceData : (series[0]?.data ?? []);
  const animationDuration = Math.max(
    rootAnimationDuration,
    ...series.map((item) =>
      typeof item.props.animationDuration === "number" &&
      item.props.animationDuration > 0
        ? item.props.animationDuration
        : rootAnimationDuration
    )
  );
  const xAxis = getChildProps(children, XAxis);
  const yAxis = getChildProps(children, YAxis);
  const zAxis = getChildProps(children, ZAxis);
  const brushProps = getChildProps(children, Brush);
  const chartChildren = React.Children.toArray(children);
  const tooltipChildren = chartChildren.filter((child) =>
    isElementOfType(child, ChartTooltip)
  );
  const renderChildren = chartChildren.filter(
    (child) => !isElementOfType(child, ChartTooltip)
  );
  const hasXAxis = chartChildren.some((child) => isElementOfType(child, XAxis));
  const hasYAxis = chartChildren.some((child) => isElementOfType(child, YAxis));
  const hasBrush = chartChildren.some((child) => isElementOfType(child, Brush));
  const hasLegend = chartChildren.some((child) =>
    isElementOfType(child, ChartLegend)
  );
  const margin: ChartMargin = {
    bottom:
      marginProp?.bottom ??
      (hasXAxis && !xAxis.hide ? 32 : 8) +
        (hasBrush ? 36 : 0) +
        (hasLegend ? 36 : 0),
    left: marginProp?.left ?? (hasYAxis && !yAxis.hide ? 52 : 8),
    right: marginProp?.right ?? 12,
    top: marginProp?.top ?? 12,
  };
  const plot = {
    height: Math.max(0, height - margin.top - margin.bottom),
    width: Math.max(0, width - margin.left - margin.right),
    x: margin.left,
    y: margin.top,
  };
  const categoryKey = xAxis.dataKey as DataKey | undefined;
  const [activeTooltip, setActiveTooltip] =
    React.useState<ActiveTooltip | null>(null);
  const [brushRange, setBrushRange] = React.useState<[number, number]>([
    Number(brushProps.startIndex ?? 0),
    Number(brushProps.endIndex ?? Math.max(0, chartData.length - 1)),
  ]);
  const [hiddenSeries, setHiddenSeries] = React.useState<string[]>([]);
  const [animationProgress, setAnimationProgress] = React.useState(0);
  React.useEffect(() => {
    const lastIndex = Math.max(0, chartData.length - 1);
    const start = Math.max(
      0,
      Math.min(lastIndex, Number(brushProps.startIndex ?? 0))
    );
    const end = Math.max(
      0,
      Math.min(lastIndex, Number(brushProps.endIndex ?? lastIndex))
    );
    setBrushRange([Math.min(start, end), Math.max(start, end)]);
  }, [brushProps.endIndex, brushProps.startIndex, chartData.length]);
  React.useEffect(() => {
    if (reducedMotion) {
      setAnimationProgress(1);
      return;
    }
    if (typeof window.requestAnimationFrame !== "function") {
      setAnimationProgress(1);
      return;
    }
    let startTime: number | undefined;
    let frame = 0;
    const update = (timestamp: number) => {
      startTime ??= timestamp;
      const progress = Math.min(1, (timestamp - startTime) / animationDuration);
      setAnimationProgress(progress);
      if (progress < 1) {
        frame = window.requestAnimationFrame(update);
      }
    };
    frame = window.requestAnimationFrame(update);
    return () => window.cancelAnimationFrame(frame);
  }, [animationDuration, reducedMotion]);
  const numericValues = series.flatMap((item) => {
    const dataKey = item.props.dataKey as DataKey | undefined;
    return item.data.flatMap((datum, index) => {
      const value = asNumber(getDataValue(datum, dataKey, index));
      return value === undefined
        ? []
        : [getStackOffsetValue(series, item, index, value, stackOffset)];
    });
  });
  const stackedTotals = new Map<string, number>();
  series.forEach((item) => {
    if (item.props.stackId === undefined || item.props.stackId === null) {
      return;
    }
    item.data.forEach((datum, index) => {
      const value = asNumber(
        getDataValue(datum, item.props.dataKey as DataKey, index)
      );
      if (value === undefined) {
        return;
      }
      const key = `${String(item.props.stackId)}:${index}:${Math.sign(value)}`;
      stackedTotals.set(
        key,
        (stackedTotals.get(key) ?? 0) +
          getStackOffsetValue(series, item, index, value, stackOffset)
      );
    });
  });
  numericValues.push(...stackedTotals.values());
  const yDomain = getNumericDomain(
    numericValues,
    Array.isArray(yAxis.domain) ? (yAxis.domain as AxisDomain) : undefined
  );
  const xDomain = getNumericDomain(
    series
      .flatMap((item) =>
        item.data.map((datum, index) =>
          asNumber(
            getDataValue(datum, xAxis.dataKey as DataKey | undefined, index)
          )
        )
      )
      .filter((value): value is number => value !== undefined),
    Array.isArray(xAxis.domain) ? (xAxis.domain as AxisDomain) : undefined
  );
  const x = React.useCallback(
    (value: unknown, index: number) => {
      if (xAxis.type === "number") {
        const numeric = asNumber(value) ?? index;
        const range = xDomain[1] - xDomain[0];
        return plot.x + ((numeric - xDomain[0]) / range) * plot.width;
      }
      const start = Math.min(brushRange[0], Math.max(0, chartData.length - 1));
      const end = Math.min(brushRange[1], Math.max(0, chartData.length - 1));
      const count = Math.max(1, end - start + 1);
      return plot.x + ((index - start + 0.5) / count) * plot.width;
    },
    [brushRange, chartData.length, plot.width, plot.x, xAxis.type, xDomain]
  );
  const y = React.useCallback(
    (value: unknown) => {
      const numeric = asNumber(value) ?? 0;
      return (
        plot.y +
        plot.height -
        ((numeric - yDomain[0]) / (yDomain[1] - yDomain[0])) * plot.height
      );
    },
    [plot.height, plot.y, yDomain]
  );
  const context = React.useMemo<ChartContextValue>(
    () => ({
      animationEasing: parsedMotion?.easing,
      animationDuration,
      animationProgress,
      activeTooltip,
      brushRange,
      chartData,
      chartFamily,
      hiddenSeries,
      reducedMotion,
      height,
      margin,
      plot,
      rootProps: {
        ...props,
        animationDuration: rootAnimationDuration,
        data: dataProp,
        height: heightProp,
        id,
        margin: marginProp,
        hasBrush,
        hasLegend,
        syncId,
        stackOffset,
        width: widthProp,
      },
      series,
      setActiveTooltip,
      setHiddenSeries,
      setBrushRange,
      width,
      x,
      xAxis,
      y,
      yDomain,
      yAxis,
      zAxis,
    }),
    [
      parsedMotion?.easing,
      animationDuration,
      animationProgress,
      activeTooltip,
      brushRange,
      chartData,
      chartFamily,
      hiddenSeries,
      reducedMotion,
      height,
      margin,
      plot,
      props,
      rootAnimationDuration,
      series,
      syncId,
      width,
      x,
      xAxis,
      setHiddenSeries,
      y,
      yDomain,
      yAxis,
      zAxis,
    ]
  );

  const activateIndex = React.useCallback(
    (index: number) => {
      const boundedIndex = Math.max(0, Math.min(chartData.length - 1, index));
      const datum = chartData[boundedIndex];
      if (!datum) {
        return;
      }
      const payload = series.flatMap((item) => {
        const seriesDatum = item.data[boundedIndex];
        const dataKey = item.props.dataKey;
        if (
          !seriesDatum ||
          dataKey === undefined ||
          hiddenSeries.includes(String(dataKey))
        ) {
          return [];
        }
        const key = String(dataKey);
        const value = getDataValue(
          seriesDatum,
          dataKey as DataKey,
          boundedIndex
        );
        const name = (item.props.name as React.ReactNode) ?? key;
        return [
          {
            color: chartColor(item.props, item.index),
            dataKey: key,
            name,
            payload: seriesDatum,
            unit: item.props.unit as string | undefined,
            value,
          },
        ];
      });
      setActiveTooltip({
        index: boundedIndex,
        label: getDataValue(datum, categoryKey, boundedIndex) ?? boundedIndex,
        payload,
        x: x(getDataValue(datum, categoryKey, boundedIndex), boundedIndex),
        y: y(payload[0]?.value),
      });
    },
    [chartData, categoryKey, hiddenSeries, series, x, y]
  );
  React.useEffect(() => {
    if (!syncId) {
      return;
    }
    let listeners = chartSyncListeners.get(syncId);
    if (!listeners) {
      listeners = new Set();
      chartSyncListeners.set(syncId, listeners);
    }
    listeners.add(activateIndex);
    return () => {
      listeners?.delete(activateIndex);
      if (listeners?.size === 0) {
        chartSyncListeners.delete(syncId);
      }
    };
  }, [activateIndex, syncId]);
  const onMarkEnter = React.useCallback(
    (
      index: number,
      pointX: number,
      pointY: number,
      selectedDatum?: ChartDatum
    ) => {
      const datum = selectedDatum ?? chartData[index];
      if (!datum) {
        return;
      }
      const payload = series.flatMap((item) => {
        const seriesDatum = item.data[index];
        const dataKey = item.props.dataKey;
        if (
          !seriesDatum ||
          dataKey === undefined ||
          hiddenSeries.includes(String(dataKey))
        ) {
          return [];
        }
        const key = String(dataKey);
        return [
          {
            color: chartColor(item.props, item.index),
            dataKey: key,
            name: (item.props.name as React.ReactNode) ?? key,
            payload: seriesDatum,
            unit: item.props.unit as string | undefined,
            value: getDataValue(seriesDatum, dataKey as DataKey, index),
          },
        ];
      });
      if (payload.length === 0 && selectedDatum) {
        const chartOptions = props as Record<string, unknown>;
        const selectedDataKey = chartOptions.dataKey as DataKey | undefined;
        const dataKey = String(selectedDataKey ?? "value");
        payload.push({
          color: chartColor({}, index),
          dataKey,
          name:
            getValueLabel(selectedDatum.name) ||
            (chartOptions.name as React.ReactNode) ||
            dataKey,
          payload: selectedDatum,
          unit: undefined,
          value:
            getDataValue(selectedDatum, selectedDataKey) ??
            asNumber(selectedDatum.value) ??
            getNodeValue(selectedDatum, selectedDataKey),
        });
      }
      setActiveTooltip({
        index,
        label: getDataValue(datum, categoryKey, index) ?? index,
        payload,
        x: pointX,
        y: pointY,
      });
      if (syncId) {
        chartSyncListeners.get(syncId)?.forEach((listener) => {
          if (listener !== activateIndex) {
            listener(index);
          }
        });
      }
    },
    [activateIndex, chartData, categoryKey, hiddenSeries, series, syncId]
  );
  const generatedId = React.useId().replace(/:/g, "");
  const resolvedId = id ?? `chart-${generatedId}`;

  return (
    <ChartContext.Provider value={context}>
      <div
        className={className}
        data-chart-family={chartFamily}
        data-slot="chart-engine"
        ref={containerRef}
        style={{
          height: typeof heightProp === "number" ? heightProp : "100%",
          position: "relative",
          width: typeof widthProp === "number" ? widthProp : "100%",
          ...style,
        }}
        {...containerProps}
      >
        <style>{`
          [data-slot="chart-engine"] svg:focus:not(:focus-visible),
          [data-slot="chart-engine"] svg [tabindex]:focus:not(:focus-visible) {
            outline: none;
          }
          [data-slot="chart-engine"] svg:focus-visible {
            outline: 2px solid var(--ring, #6366f1);
            outline-offset: 2px;
          }
          [data-slot="chart-engine"] svg [tabindex]:focus-visible {
            filter: drop-shadow(0 0 2px var(--ring, #6366f1));
          }
        `}</style>
        <svg
          aria-label={props["aria-label"] as string | undefined}
          aria-labelledby={desc ? `${resolvedId}-desc` : `${resolvedId}-title`}
          aria-roledescription="chart"
          className="block h-full w-full overflow-visible"
          data-accessibility-layer={accessibilityLayer || undefined}
          height={height}
          id={resolvedId}
          onKeyDown={(event) => {
            if (event.key === "ArrowRight" || event.key === "ArrowDown") {
              event.preventDefault();
              activateIndex((activeTooltip?.index ?? -1) + 1);
            } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
              event.preventDefault();
              activateIndex((activeTooltip?.index ?? 1) - 1);
            } else if (event.key === "Escape") {
              setActiveTooltip(null);
            }
          }}
          onPointerLeave={() => setActiveTooltip(null)}
          role={accessibilityLayer ? "application" : undefined}
          tabIndex={accessibilityLayer ? 0 : undefined}
          viewBox={`0 0 ${width} ${height}`}
          width={width}
        >
          <title id={`${resolvedId}-title`}>
            {getValueLabel(props["aria-label"]) || "Chart"}
          </title>
          {desc && <desc id={`${resolvedId}-desc`}>{desc}</desc>}
          {renderChildren}
          {chartFamily === "treemap" && (
            <TreemapMarks onMarkEnter={onMarkEnter} />
          )}
          {chartFamily === "sankey" && (
            <SankeyMarks onMarkEnter={onMarkEnter} />
          )}
          {chartFamily === "sunburst" && (
            <SunburstMarks onMarkEnter={onMarkEnter} />
          )}
          {tooltipChildren}
        </svg>
      </div>
    </ChartContext.Provider>
  );
}

function createChartRoot(chartFamily: ChartFamily) {
  const ChartRoot = (props: CartesianChartProps) => (
    <ChartFrame chartFamily={chartFamily} {...props} />
  );
  ChartRoot.displayName = `${chartFamily[0].toUpperCase()}${chartFamily.slice(1)}Chart`;
  return ChartRoot;
}

const AreaChart = createChartRoot("area");
const BarChart = createChartRoot("bar");
const ComposedChart = createChartRoot("composed");
const FunnelChart = createChartRoot("funnel");
const LineChart = createChartRoot("line");
const PieChart = createChartRoot("pie");
const RadarChart = createChartRoot("radar");
const RadialBarChart = createChartRoot("radialBar");
const ScatterChart = createChartRoot("scatter");

interface ResponsiveContainerProps extends React.ComponentProps<"div"> {
  aspect?: number;
  debounce?: number;
  height?: number | string;
  maxHeight?: number;
  minHeight?: number;
  minWidth?: number;
  onResize?: (width: number, height: number) => void;
  width?: number | string;
}

function ResponsiveContainer({
  aspect,
  children,
  debounce = 0,
  height = "100%",
  maxHeight,
  minHeight = 0,
  minWidth = 0,
  onResize,
  style,
  width = "100%",
  ...props
}: ResponsiveContainerProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [size, setSize] = React.useState({ height: 0, width: 0 });
  React.useEffect(() => {
    const element = containerRef.current;
    if (!element || typeof ResizeObserver === "undefined") {
      return;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new ResizeObserver((entries) => {
      const bounds = entries[0]?.contentRect;
      if (!bounds) {
        return;
      }
      const next = {
        height: Math.max(
          minHeight,
          Math.min(maxHeight ?? Number.POSITIVE_INFINITY, bounds.height)
        ),
        width: Math.max(minWidth, bounds.width),
      };
      const applySize = () => {
        setSize(next);
        onResize?.(next.width, next.height);
      };
      if (debounce > 0) {
        clearTimeout(timer);
        timer = setTimeout(applySize, debounce);
      } else {
        applySize();
      }
    });
    observer.observe(element);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, [debounce, maxHeight, minHeight, minWidth, onResize]);

  const computedHeight =
    aspect && size.width > 0 ? size.width / aspect : size.height;
  const child = React.Children.only(children);
  const measuredChild =
    React.isValidElement(child) && size.width > 0 && computedHeight > 0
      ? React.cloneElement(child as React.ReactElement<CartesianChartProps>, {
          height: computedHeight,
          width: size.width,
        })
      : child;

  return (
    <div
      data-slot="responsive-chart-container"
      ref={containerRef}
      style={{
        aspectRatio: aspect,
        height: aspect ? "auto" : height,
        maxHeight,
        minHeight,
        minWidth,
        position: "relative",
        width,
        ...style,
      }}
      {...props}
    >
      {measuredChild}
    </div>
  );
}

interface CartesianAxisComponentProps extends Record<string, unknown> {
  angle?: number;
  axisLine?: boolean;
  dataKey?: DataKey;
  domain?: AxisDomain | Array<number | string | ((value: number) => number)>;
  hide?: boolean;
  label?: React.ReactNode;
  minTickGap?: number;
  orientation?: "bottom" | "left" | "right" | "top";
  tick?:
    | boolean
    | React.ReactElement
    | ((props: Record<string, unknown>) => React.ReactNode);
  tickCount?: number;
  tickFormatter?: (value: unknown, index: number) => React.ReactNode;
  tickLine?: boolean;
  tickMargin?: number;
  tickSize?: number;
  ticks?: unknown[];
  type?: "category" | "number";
}

function XAxis(props: CartesianAxisComponentProps = {}) {
  const chart = useChartContext("XAxis");
  return <CartesianAxis orientation="bottom" {...chart.xAxis} {...props} />;
}

function YAxis(props: CartesianAxisComponentProps = {}) {
  const chart = useChartContext("YAxis");
  return <CartesianAxis orientation="left" {...chart.yAxis} {...props} />;
}

function ZAxis(_props: { dataKey?: DataKey; range?: [number, number] }) {
  useChartContext("ZAxis");
  return null;
}

interface CartesianAxisProps extends Record<string, unknown> {
  orientation: "bottom" | "left" | "right" | "top";
}

function CartesianAxis({ orientation, ...props }: CartesianAxisProps) {
  const chart = useChartContext("CartesianAxis");
  if (props.hide) {
    return null;
  }
  const isHorizontal = orientation === "bottom" || orientation === "top";
  const axisPosition =
    orientation === "bottom"
      ? chart.plot.y + chart.plot.height
      : orientation === "top"
        ? chart.plot.y
        : orientation === "right"
          ? chart.plot.x + chart.plot.width
          : chart.plot.x;
  const ticks = Array.isArray(props.ticks)
    ? props.ticks
    : isHorizontal
      ? chart.chartData
          .slice(chart.brushRange[0], chart.brushRange[1] + 1)
          .map((datum, offset) => {
            const index = chart.brushRange[0] + offset;
            return (
              getDataValue(
                datum,
                props.dataKey as DataKey | undefined,
                index
              ) ?? index
            );
          })
      : getTickValues(chart.yDomain, Number(props.tickCount ?? 5));
  const tickMargin = Number(props.tickMargin ?? 6);
  const tickSize = Number(props.tickSize ?? 6);
  const tickFormatter = props.tickFormatter as
    | ((value: unknown, index: number) => React.ReactNode)
    | undefined;
  const formattedTicks = ticks.map((tick, index) =>
    tickFormatter ? tickFormatter(tick, index) : tick
  );
  const minTickGap = Math.max(0, Number(props.minTickGap ?? 0));
  const averageTickWidth = formattedTicks.reduce(
    (max, label) => Math.max(max, getValueLabel(label).length * 6),
    0
  );
  const estimatedSlotWidth =
    chart.plot.width / Math.max(1, formattedTicks.length);
  const intervalProp = props.interval;
  const tickStep =
    typeof intervalProp === "number"
      ? Math.max(1, intervalProp + 1)
      : isHorizontal && minTickGap > 0
        ? Math.max(
            1,
            Math.ceil((averageTickWidth + minTickGap) / estimatedSlotWidth)
          )
        : 1;
  const lastTickIndex = ticks.length - 1;
  const labelIntervalCount =
    lastTickIndex > 0 ? Math.max(1, Math.floor(lastTickIndex / tickStep)) : 0;
  const visibleTickIndices = new Set(
    Array.from({ length: labelIntervalCount + 1 }, (_, index) =>
      labelIntervalCount === 0
        ? 0
        : Math.round((index * lastTickIndex) / labelIntervalCount)
    )
  );
  const axisLine = props.axisLine !== false;
  const tickLine = props.tickLine !== false;
  const axisStroke =
    (props.stroke as string | undefined) ?? "var(--border, #d4d4d8)";
  const tickStroke =
    (props.tickStroke as string | undefined) ??
    "var(--muted-foreground, #71717a)";

  return (
    <g
      className="chart-axis"
      data-axis={orientation}
      data-slot="chart-axis"
      fill="none"
      fontSize={Number(props.fontSize ?? 11)}
      stroke="none"
    >
      {axisLine &&
        (isHorizontal ? (
          <line
            stroke={axisStroke}
            x1={chart.plot.x}
            x2={chart.plot.x + chart.plot.width}
            y1={axisPosition}
            y2={axisPosition}
          />
        ) : (
          <line
            stroke={axisStroke}
            x1={axisPosition}
            x2={axisPosition}
            y1={chart.plot.y}
            y2={chart.plot.y + chart.plot.height}
          />
        ))}
      {ticks.map((tick, index) => {
        const dataIndex = isHorizontal ? chart.brushRange[0] + index : index;
        const coordinate = isHorizontal
          ? chart.x(tick, dataIndex)
          : chart.y(tick);
        const tickLabel = formattedTicks[index];
        const showLabel =
          typeof intervalProp === "number"
            ? index % tickStep === 0 || index === lastTickIndex
            : visibleTickIndices.has(index);
        const labelX = isHorizontal
          ? coordinate
          : orientation === "left"
            ? axisPosition - tickMargin
            : axisPosition + tickMargin;
        const labelY = isHorizontal
          ? axisPosition + tickMargin + 10
          : coordinate + 4;
        const customTick = props.tick;
        const payload = { index, value: tick };
        const label =
          typeof customTick === "function"
            ? customTick({
                ...props,
                index,
                payload,
                textAnchor: isHorizontal
                  ? "middle"
                  : orientation === "left"
                    ? "end"
                    : "start",
                x: labelX,
                y: labelY,
              })
            : React.isValidElement(customTick)
              ? React.cloneElement(
                  customTick as React.ReactElement<Record<string, unknown>>,
                  {
                    index,
                    payload,
                    x: labelX,
                    y: labelY,
                  }
                )
              : React.isValidElement(tickLabel)
                ? tickLabel
                : getValueLabel(tickLabel);
        return (
          <g
            key={`${orientation}-${index}`}
            transform={`translate(${labelX}, ${labelY})`}
          >
            {tickLine &&
              (isHorizontal ? (
                <line
                  stroke={tickStroke}
                  x1={0}
                  x2={0}
                  y1={-tickMargin}
                  y2={-tickMargin + tickSize}
                />
              ) : (
                <line
                  stroke={tickStroke}
                  x1={orientation === "left" ? 0 : -tickSize}
                  x2={orientation === "left" ? tickSize : 0}
                  y1={-4}
                  y2={-4}
                />
              ))}
            {showLabel &&
              customTick !== false &&
              (React.isValidElement(label) ? (
                label
              ) : (
                <text
                  fill={tickStroke}
                  textAnchor={
                    isHorizontal
                      ? "middle"
                      : orientation === "left"
                        ? "end"
                        : "start"
                  }
                  transform={
                    props.angle
                      ? `rotate(${Number(props.angle)}, ${0}, ${0})`
                      : undefined
                  }
                >
                  {label}
                </text>
              ))}
          </g>
        );
      })}
      {typeof props.label === "string" && (
        <text
          fill={tickStroke}
          textAnchor="middle"
          transform={
            isHorizontal
              ? `translate(${chart.plot.x + chart.plot.width / 2}, ${axisPosition + 28})`
              : `translate(${orientation === "left" ? 14 : axisPosition + 30}, ${chart.plot.y + chart.plot.height / 2}) rotate(-90)`
          }
        >
          {props.label}
        </text>
      )}
    </g>
  );
}

interface CartesianGridProps extends React.SVGProps<SVGSVGElement> {
  horizontal?: boolean;
  horizontalPoints?: number[];
  vertical?: boolean;
  verticalPoints?: number[];
}

function CartesianGrid({
  horizontal = true,
  horizontalPoints,
  stroke = "var(--border, #e4e4e7)",
  strokeDasharray,
  vertical = true,
  verticalPoints,
}: CartesianGridProps) {
  const chart = useChartContext("CartesianGrid");
  const yValues =
    horizontalPoints ??
    getTickValues(
      getNumericDomain(
        chart.series.flatMap((series) =>
          series.data.flatMap((datum, index) => {
            const value = asNumber(
              getDataValue(datum, series.props.dataKey as DataKey, index)
            );
            return value === undefined ? [] : [value];
          })
        )
      ),
      5
    ).map((value) => chart.y(value));
  const xValues =
    verticalPoints ??
    chart.chartData
      .slice(chart.brushRange[0], chart.brushRange[1] + 1)
      .map((_, offset) =>
        chart.x(
          getDataValue(
            chart.chartData[chart.brushRange[0] + offset] ?? {},
            chart.xAxis.dataKey as DataKey | undefined,
            chart.brushRange[0] + offset
          ),
          chart.brushRange[0] + offset
        )
      );
  return (
    <g data-slot="chart-grid" fill="none">
      {horizontal &&
        yValues.map((coordinate, index) => (
          <line
            key={`h-${index}`}
            stroke={stroke}
            strokeDasharray={strokeDasharray}
            x1={chart.plot.x}
            x2={chart.plot.x + chart.plot.width}
            y1={coordinate}
            y2={coordinate}
          />
        ))}
      {vertical &&
        xValues.map((coordinate, index) => (
          <line
            key={`v-${index}`}
            stroke={stroke}
            strokeDasharray={strokeDasharray}
            x1={coordinate}
            x2={coordinate}
            y1={chart.plot.y}
            y2={chart.plot.y + chart.plot.height}
          />
        ))}
    </g>
  );
}

function PolarGrid() {
  const chart = useChartContext("PolarGrid");
  const cx = chart.plot.x + chart.plot.width / 2;
  const cy = chart.plot.y + chart.plot.height / 2;
  const radius = Math.max(0, Math.min(chart.plot.width, chart.plot.height) / 2);
  const count = Math.max(3, chart.chartData.length || 5);
  const spokes = Array.from({ length: count }, (_, index) =>
    getPoint(cx, cy, radius, -90 + (index * 360) / count)
  );
  return (
    <g data-slot="polar-grid" fill="none" stroke="var(--border, #e4e4e7)">
      {[0.25, 0.5, 0.75, 1].map((factor) => (
        <polygon
          key={factor}
          points={spokes
            .map(
              (point) =>
                `${cx + (point.x - cx) * factor},${cy + (point.y - cy) * factor}`
            )
            .join(" ")}
        />
      ))}
      {spokes.map((point, index) => (
        <line
          key={`spoke-${index}`}
          x1={cx}
          x2={point.x}
          y1={cy}
          y2={point.y}
        />
      ))}
    </g>
  );
}

function PolarAngleAxis(props: Record<string, unknown>) {
  const chart = useChartContext("PolarAngleAxis");
  const count = Math.max(1, chart.chartData.length);
  const cx = chart.plot.x + chart.plot.width / 2;
  const cy = chart.plot.y + chart.plot.height / 2;
  const radius = Math.min(chart.plot.width, chart.plot.height) / 2 + 14;
  return (
    <g
      data-slot="polar-angle-axis"
      fill="var(--muted-foreground, #71717a)"
      fontSize="11"
    >
      {chart.chartData.map((datum, index) => {
        const angle = -90 + (index * 360) / count;
        const point = getPoint(cx, cy, radius, angle);
        return (
          <text key={index} textAnchor="middle" x={point.x} y={point.y}>
            {getValueLabel(
              getDataValue(datum, props.dataKey as DataKey, index)
            )}
          </text>
        );
      })}
    </g>
  );
}

function PolarRadiusAxis() {
  useChartContext("PolarRadiusAxis");
  return null;
}

interface BaseSeriesProps {
  activeBar?: boolean | React.ReactElement | Record<string, unknown>;
  activeDot?: boolean | React.ReactElement | Record<string, unknown>;
  animationDuration?: number;
  animationEasing?: string;
  background?: boolean | string;
  barCategoryGap?: number | string;
  barGap?: number | string;
  barSize?: number | string;
  baseValue?: number | "dataMin" | "dataMax";
  connectNulls?: boolean;
  data?: readonly ChartDatum[];
  dataKey?: DataKey;
  dot?: boolean | React.ReactElement | Record<string, unknown>;
  fill?: string;
  fillOpacity?: number;
  isAnimationActive?: boolean;
  label?:
    | boolean
    | React.ReactElement
    | ((entry: ChartDatum) => React.ReactNode);
  layout?: "horizontal" | "vertical";
  maxBarSize?: number;
  minPointSize?: number;
  name?: React.ReactNode;
  onClick?: (
    datum: ChartDatum,
    index: number,
    event: React.MouseEvent<SVGElement>
  ) => void;
  r?: number;
  radius?: number | number[];
  shape?:
    | React.ReactElement
    | ((props: Record<string, unknown>) => React.ReactNode);
  stackId?: string | number;
  stroke?: string;
  strokeDasharray?: string;
  strokeWidth?: number;
  type?: "linear" | "monotone" | "step" | "stepAfter" | "stepBefore";
  unit?: string;
}

type SeriesSvgProps<T extends SVGElement> = BaseSeriesProps &
  Omit<React.SVGProps<T>, keyof BaseSeriesProps>;

function findSeries(
  chart: ChartContextValue,
  type: SeriesDefinition["type"],
  props: Record<string, unknown>
): SeriesDefinition | undefined {
  return (
    chart.series.find((item) => item.type === type && item.props === props) ??
    chart.series.find(
      (item) =>
        item.type === type &&
        item.props.dataKey === props.dataKey &&
        item.props.name === props.name
    )
  );
}

function isSeriesHidden(
  chart: ChartContextValue,
  dataKey: DataKey | undefined
) {
  return dataKey !== undefined && chart.hiddenSeries.includes(String(dataKey));
}

function getSeriesValue(
  series: SeriesDefinition,
  index: number
): { datum: ChartDatum; value: unknown } | undefined {
  const datum = series.data[index];
  if (!datum) {
    return undefined;
  }
  return {
    datum,
    value: getDataValue(datum, series.props.dataKey as DataKey, index),
  };
}

function getStackOffsetValue(
  seriesCollection: SeriesDefinition[],
  current: SeriesDefinition,
  index: number,
  value: number,
  stackOffset: "expand" | "none"
): number {
  const stackId = current.props.stackId;
  if (stackOffset !== "expand" || stackId === undefined || stackId === null) {
    return value;
  }
  const total = seriesCollection.reduce((sum, series) => {
    if (series.type !== current.type || series.props.stackId !== stackId) {
      return sum;
    }
    const entry = getSeriesValue(series, index);
    const entryValue = entry ? asNumber(entry.value) : undefined;
    return entryValue !== undefined &&
      Math.sign(entryValue) === Math.sign(value)
      ? sum + Math.abs(entryValue)
      : sum;
  }, 0);
  return total === 0 ? 0 : value / total;
}

function getStackBase(
  chart: ChartContextValue,
  current: SeriesDefinition,
  index: number,
  value: number
): number {
  const stackId = current.props.stackId;
  if (stackId === undefined || stackId === null) {
    return 0;
  }
  let base = 0;
  for (const series of chart.series) {
    if (series === current) {
      break;
    }
    if (series.type !== current.type || series.props.stackId !== stackId) {
      continue;
    }
    const previous = getSeriesValue(series, index);
    const previousValue = previous ? asNumber(previous.value) : undefined;
    if (
      previousValue !== undefined &&
      Math.sign(previousValue) === Math.sign(value)
    ) {
      base += getStackOffsetValue(
        chart.series,
        series,
        index,
        previousValue,
        (chart.rootProps.stackOffset as "expand" | "none" | undefined) ?? "none"
      );
    }
  }
  return base;
}

function showTooltipForMark(
  chart: ChartContextValue,
  index: number,
  x: number,
  y: number,
  selectedDatum?: ChartDatum
) {
  const datum = selectedDatum ?? chart.chartData[index];
  if (!datum) {
    return;
  }
  const payload = chart.series.flatMap((series) => {
    const entry = getSeriesValue(series, index);
    if (
      !entry ||
      series.props.dataKey === undefined ||
      chart.hiddenSeries.includes(String(series.props.dataKey))
    ) {
      return [];
    }
    const dataKey = String(series.props.dataKey);
    return [
      {
        color: chartColor(series.props, series.index),
        dataKey,
        name: (series.props.name as React.ReactNode) ?? dataKey,
        payload: entry.datum,
        unit: series.props.unit as string | undefined,
        value: entry.value,
      },
    ];
  });
  chart.setActiveTooltip({
    index,
    label:
      getDataValue(datum, chart.xAxis.dataKey as DataKey | undefined, index) ??
      index,
    payload,
    x,
    y,
  });
}

function getLinePath(points: Point[], type: BaseSeriesProps["type"]): string {
  if (points.length === 0) {
    return "";
  }
  return points
    .map((point, index) => {
      if (index === 0) {
        return `M ${point.x} ${point.y}`;
      }
      const previous = points[index - 1];
      if (!previous) {
        return "";
      }
      if (type === "step" || type === "stepAfter") {
        return `H ${point.x} V ${point.y}`;
      }
      if (type === "stepBefore") {
        return `V ${point.y} H ${point.x}`;
      }
      if (type === "monotone") {
        const middleX = (previous.x + point.x) / 2;
        return `C ${middleX} ${previous.y}, ${middleX} ${point.y}, ${point.x} ${point.y}`;
      }
      return `L ${point.x} ${point.y}`;
    })
    .join(" ");
}

function Bar(props: SeriesSvgProps<SVGRectElement>) {
  const chart = useChartContext("Bar");
  if (isSeriesHidden(chart, props.dataKey)) {
    return null;
  }
  const series = findSeries(chart, "Bar", props as Record<string, unknown>);
  if (!series) {
    return null;
  }
  const barSeries = chart.series.filter((item) => item.type === "Bar");
  const seriesIndex = barSeries.indexOf(series);
  const stackId = props.stackId;
  const groupedSeries =
    stackId === undefined
      ? barSeries.filter((item) => item.props.stackId === undefined)
      : barSeries.filter((item) => item.props.stackId === stackId);
  const groupIndex = groupedSeries.indexOf(series);
  const groupCount = Math.max(1, groupedSeries.length);
  const visibleCount = Math.max(
    1,
    chart.brushRange[1] - chart.brushRange[0] + 1
  );
  const categoryWidth = chart.plot.width / visibleCount;
  const categoryGap = getPercent(
    props.barCategoryGap ??
      (chart.rootProps.barCategoryGap as number | string | undefined) ??
      "20%",
    categoryWidth
  );
  const barGap = getPercent(
    props.barGap ??
      (chart.rootProps.barGap as number | string | undefined) ??
      "10%",
    categoryWidth
  );
  const defaultBarWidth =
    (categoryWidth - categoryGap - barGap * Math.max(0, groupCount - 1)) /
    (stackId === undefined ? groupCount : 1);
  const barWidth =
    typeof props.barSize === "number"
      ? props.barSize
      : typeof props.barSize === "string"
        ? Math.min(categoryWidth, getPercent(props.barSize, categoryWidth))
        : Math.min(
            Number(
              props.maxBarSize ??
                chart.rootProps.maxBarSize ??
                Number.POSITIVE_INFINITY
            ),
            Math.max(1, defaultBarWidth)
          );
  const radius = Array.isArray(props.radius)
    ? Math.max(...props.radius.map(Number))
    : Number(props.radius ?? 0);
  const startIndex = chart.brushRange[0];
  const endIndex = chart.brushRange[1];
  const color = chartColor(props as Record<string, unknown>, seriesIndex);
  const animationProgress = getAnimationProgress(
    chart,
    props as Record<string, unknown>
  );
  const labelList = React.Children.toArray(props.children).find((child) =>
    isElementOfType(child, LabelList)
  );
  const labelListProps = isElementOfType(labelList, LabelList)
    ? labelList.props
    : {};
  const elements = series.data.flatMap((datum, index) => {
    if (index < startIndex || index > endIndex) {
      return [];
    }
    const value = asNumber(getDataValue(datum, props.dataKey, index));
    if (value === undefined) {
      return [];
    }
    const stackOffset =
      (chart.rootProps.stackOffset as "expand" | "none" | undefined) ?? "none";
    const stackedValue = getStackOffsetValue(
      chart.series,
      series,
      index,
      value,
      stackOffset
    );
    const animatedValue = stackedValue * animationProgress;
    const base =
      getStackBase(chart, series, index, stackedValue) * animationProgress;
    const topValue = base + animatedValue;
    const y1 = chart.y(base);
    const y2 = chart.y(topValue);
    const isActive = chart.activeTooltip?.index === index;
    const groupedOffset =
      stackId === undefined
        ? (groupIndex - (groupCount - 1) / 2) * (barWidth + barGap)
        : 0;
    const x = chart.x(
      getDataValue(datum, chart.xAxis.dataKey as DataKey | undefined, index),
      index
    );
    const rect = {
      fill: isActive
        ? "var(--accent, #f4f4f5)"
        : ((datum.fill as string | undefined) ?? color),
      height: Math.max(0, Math.abs(y1 - y2)),
      index,
      payload: datum,
      value: animatedValue,
      width: barWidth,
      x: x + groupedOffset - barWidth / 2,
      y: Math.min(y1, y2),
    };
    const handleEnter = () => showTooltipForMark(chart, index, x, y2, datum);
    const Shape = props.shape;
    if (typeof Shape === "function") {
      return [
        <React.Fragment key={`bar-${index}`}>
          {React.createElement(Shape, rect)}
        </React.Fragment>,
      ];
    }
    if (React.isValidElement(Shape)) {
      return [
        React.cloneElement(
          Shape as React.ReactElement<Record<string, unknown>>,
          { ...rect, key: `bar-${index}`, onPointerEnter: handleEnter }
        ),
      ];
    }
    return [
      <rect
        aria-label={`${getValueLabel(props.name ?? props.dataKey)}: ${value}`}
        className="chart-bar"
        data-index={index}
        data-slot="chart-bar"
        key={`bar-${index}`}
        onClick={(event) => props.onClick?.(datum, index, event)}
        onFocus={handleEnter}
        onPointerEnter={handleEnter}
        role="button"
        rx={radius}
        style={{
          cursor: props.onClick ? "pointer" : undefined,
          transition: chart.reducedMotion
            ? undefined
            : `fill 220ms cubic-bezier(0.4, 0, 0.2, 1), all ${props.animationDuration ?? 250}ms ${props.animationEasing ?? "ease"}`,
        }}
        tabIndex={0}
        {...rect}
      />,
    ];
  });
  const labelKey =
    (labelListProps.dataKey as DataKey | undefined) ?? props.dataKey;
  const labels =
    props.label || labelList
      ? series.data.flatMap((datum, index) => {
          if (index < startIndex || index > endIndex) {
            return [];
          }
          const value = getDataValue(datum, labelKey, index);
          if (value === undefined || value === null) {
            return [];
          }
          const barValue =
            asNumber(getDataValue(datum, props.dataKey, index)) ?? 0;
          const animatedBarValue = barValue * animationProgress;
          const base =
            getStackBase(chart, series, index, barValue) * animationProgress;
          const centerX = chart.x(
            getDataValue(
              datum,
              chart.xAxis.dataKey as DataKey | undefined,
              index
            ),
            index
          );
          const topY = chart.y(base + animatedBarValue);
          const offset = Number(labelListProps.offset ?? 5);
          const position =
            (labelListProps.position as string | undefined) ?? "top";
          const text =
            typeof props.label === "function"
              ? props.label({ ...datum, index, value: animatedBarValue })
              : getValueLabel(
                  labelKey === props.dataKey ? animatedBarValue : value
                );
          return [
            <text
              fill={
                (labelListProps.fill as string | undefined) ??
                "var(--foreground, #18181b)"
              }
              fontSize={Number(labelListProps.fontSize ?? 10)}
              key={`bar-label-${index}`}
              pointerEvents="none"
              textAnchor="middle"
              x={
                centerX +
                (stackId === undefined
                  ? (groupIndex - (groupCount - 1) / 2) * (barWidth + barGap)
                  : 0)
              }
              y={position === "inside" ? topY + offset + 10 : topY - offset}
            >
              {text}
            </text>,
          ];
        })
      : [];
  return (
    <g data-series={String(props.dataKey)}>
      {props.background &&
        chart.chartData
          .slice(startIndex, endIndex + 1)
          .map((_, offset) => (
            <rect
              fill={
                typeof props.background === "string"
                  ? props.background
                  : "var(--muted, #e4e4e7)"
              }
              height={chart.plot.height}
              key={`bar-background-${offset}`}
              width={categoryWidth}
              x={chart.plot.x + offset * categoryWidth}
              y={chart.plot.y}
            />
          ))}
      {elements}
      {labels}
    </g>
  );
}
Bar.displayName = "Bar";

function Line(props: SeriesSvgProps<SVGPathElement>) {
  const chart = useChartContext("Line");
  if (isSeriesHidden(chart, props.dataKey)) {
    return null;
  }
  const series = findSeries(chart, "Line", props as Record<string, unknown>);
  if (!series) {
    return null;
  }
  const startIndex = chart.brushRange[0];
  const endIndex = chart.brushRange[1];
  const animationProgress = getAnimationProgress(
    chart,
    props as Record<string, unknown>
  );
  const points: Point[] = series.data.flatMap((datum, index) => {
    if (index < startIndex || index > endIndex) {
      return [];
    }
    const value = asNumber(getDataValue(datum, props.dataKey, index));
    if (value === undefined) {
      return props.connectNulls
        ? []
        : [{ index, x: chart.x(undefined, index), y: Number.NaN, value: 0 }];
    }
    return [
      {
        index,
        value,
        x: chart.x(
          getDataValue(
            datum,
            chart.xAxis.dataKey as DataKey | undefined,
            index
          ),
          index
        ),
        y: chart.y(value * animationProgress),
      },
    ];
  });
  const validPoints = points.filter((point) => Number.isFinite(point.y));
  const resolvedType =
    props.type ?? (chart.rootProps.type as BaseSeriesProps["type"]);
  const path = props.connectNulls
    ? getLinePath(validPoints, resolvedType)
    : points
        .reduce<Point[][]>((segments, point) => {
          if (!Number.isFinite(point.y)) {
            if (segments.at(-1)?.length) {
              segments.push([]);
            }
            return segments;
          }
          if (!segments.length) {
            segments.push([]);
          }
          segments.at(-1)?.push(point);
          return segments;
        }, [])
        .map((segment) => getLinePath(segment, resolvedType))
        .join(" ");
  const color = chartColor(props as Record<string, unknown>, series.index);
  const showDots = props.dot !== false;
  const dotOptions =
    props.dot &&
    typeof props.dot === "object" &&
    !React.isValidElement(props.dot)
      ? props.dot
      : {};
  return (
    <g data-series={String(props.dataKey)}>
      {path && (
        <path
          className="chart-line"
          d={path}
          data-slot="chart-line"
          fill="none"
          stroke={props.stroke ?? color}
          strokeDasharray={props.strokeDasharray}
          strokeWidth={props.strokeWidth ?? 2}
          style={{
            transition:
              chart.reducedMotion ||
              chart.animationProgress < 1 ||
              props.isAnimationActive === false
                ? undefined
                : `all ${props.animationDuration ?? 400}ms ${props.animationEasing ?? "ease"}`,
          }}
        />
      )}
      {showDots &&
        validPoints.map((point) => (
          <circle
            aria-label={`${getValueLabel(props.name ?? props.dataKey)}: ${point.value}`}
            cx={point.x}
            cy={point.y}
            data-index={point.index}
            data-slot="chart-dot"
            fill={
              (dotOptions.fill as string | undefined) ?? props.fill ?? color
            }
            key={`dot-${point.index}`}
            onClick={(event) =>
              props.onClick?.(
                series.data[point.index] ?? {},
                point.index,
                event
              )
            }
            onFocus={() =>
              showTooltipForMark(
                chart,
                point.index,
                point.x,
                point.y,
                series.data[point.index]
              )
            }
            onPointerEnter={() =>
              showTooltipForMark(
                chart,
                point.index,
                point.x,
                point.y,
                series.data[point.index]
              )
            }
            r={
              Number(dotOptions.r ?? 3) * animationProgress +
              (chart.activeTooltip?.index === point.index &&
              props.activeDot !== false
                ? 2
                : 0)
            }
            role="button"
            stroke={
              (dotOptions.stroke as string | undefined) ?? props.stroke ?? color
            }
            strokeWidth={Number(dotOptions.strokeWidth ?? 1)}
            tabIndex={0}
          />
        ))}
    </g>
  );
}
Line.displayName = "Line";

function Area(props: SeriesSvgProps<SVGPathElement>) {
  const chart = useChartContext("Area");
  if (isSeriesHidden(chart, props.dataKey)) {
    return null;
  }
  const series = findSeries(chart, "Area", props as Record<string, unknown>);
  if (!series) {
    return null;
  }
  const animationProgress = getAnimationProgress(
    chart,
    props as Record<string, unknown>
  );
  const baseline =
    typeof props.baseValue === "number"
      ? props.baseValue
      : chart.yAxis.domain &&
          Array.isArray(chart.yAxis.domain) &&
          typeof chart.yAxis.domain[0] === "number"
        ? (chart.yAxis.domain[0] as number)
        : 0;
  const points = series.data.flatMap((datum, index) => {
    if (index < chart.brushRange[0] || index > chart.brushRange[1]) {
      return [];
    }
    const value = asNumber(getDataValue(datum, props.dataKey, index));
    if (value === undefined) {
      return [];
    }
    const stackOffset =
      (chart.rootProps.stackOffset as "expand" | "none" | undefined) ?? "none";
    const stackedValue = getStackOffsetValue(
      chart.series,
      series,
      index,
      value,
      stackOffset
    );
    const base =
      getStackBase(chart, series, index, stackedValue) * animationProgress +
      baseline;
    const top = base + stackedValue * animationProgress;
    return [
      {
        baseY: chart.y(base),
        datum,
        index,
        value,
        x: chart.x(
          getDataValue(
            datum,
            chart.xAxis.dataKey as DataKey | undefined,
            index
          ),
          index
        ),
        y: chart.y(top),
      },
    ];
  });
  if (points.length === 0) {
    return null;
  }
  const upperPath = points
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`)
    .join(" ");
  const lowerPath = points
    .slice()
    .reverse()
    .map((point) => `L ${point.x} ${point.baseY}`)
    .join(" ");
  const linePath = points
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`)
    .join(" ");
  const color = chartColor(props as Record<string, unknown>, series.index);
  return (
    <g data-series={String(props.dataKey)}>
      <path
        className="chart-area"
        d={`${upperPath} ${lowerPath} Z`}
        data-slot="chart-area"
        fill={props.fill ?? color}
        fillOpacity={props.fillOpacity ?? 0.25}
        stroke="none"
        style={{
          transition:
            chart.reducedMotion ||
            chart.animationProgress < 1 ||
            props.isAnimationActive === false
              ? undefined
              : `all ${props.animationDuration ?? 400}ms ${props.animationEasing ?? "ease"}`,
        }}
      />
      {props.stroke !== "none" && (
        <path
          d={linePath}
          fill="none"
          stroke={props.stroke ?? color}
          strokeDasharray={props.strokeDasharray}
          strokeWidth={props.strokeWidth ?? 2}
        />
      )}
      {props.dot !== false &&
        points.map((point) => (
          <circle
            aria-label={`${getValueLabel(props.name ?? props.dataKey)}: ${point.value}`}
            cx={point.x}
            cy={point.y}
            data-index={point.index}
            fill={props.fill ?? color}
            key={`area-dot-${point.index}`}
            onClick={(event) =>
              props.onClick?.(
                series.data[point.index] ?? {},
                point.index,
                event
              )
            }
            onFocus={() =>
              showTooltipForMark(
                chart,
                point.index,
                point.x,
                point.y,
                point.datum
              )
            }
            onPointerEnter={() =>
              showTooltipForMark(
                chart,
                point.index,
                point.x,
                point.y,
                point.datum
              )
            }
            r={3 * animationProgress}
            role="button"
            stroke={props.stroke ?? color}
            tabIndex={0}
          />
        ))}
    </g>
  );
}
Area.displayName = "Area";

function Scatter(props: SeriesSvgProps<SVGCircleElement>) {
  const chart = useChartContext("Scatter");
  if (isSeriesHidden(chart, props.dataKey)) {
    return null;
  }
  const series = findSeries(chart, "Scatter", props as Record<string, unknown>);
  if (!series) {
    return null;
  }
  const xKey = chart.xAxis.dataKey as DataKey | undefined;
  const yKey = props.dataKey;
  const zKey = chart.zAxis.dataKey as DataKey | undefined;
  const zValues = zKey
    ? series.data
        .map((datum, index) => asNumber(getDataValue(datum, zKey, index)))
        .filter((value): value is number => value !== undefined)
    : [];
  const zDomain = getNumericDomain(zValues);
  const range = Array.isArray(chart.zAxis.range)
    ? (chart.zAxis.range as [number, number])
    : [64, 144];
  const color = chartColor(props as Record<string, unknown>, series.index);
  const animationProgress = getAnimationProgress(
    chart,
    props as Record<string, unknown>
  );
  return (
    <g data-series={String(yKey)}>
      {series.data.map((datum, index) => {
        const xValue = getDataValue(datum, xKey, index);
        const yValue = getDataValue(datum, yKey, index);
        const numericY = asNumber(yValue);
        if (numericY === undefined) {
          return null;
        }
        const zValue = asNumber(getDataValue(datum, zKey, index));
        const radius =
          zValue === undefined
            ? Number(props.r ?? 4)
            : Math.max(
                2,
                range[0] +
                  ((zValue - zDomain[0]) / (zDomain[1] - zDomain[0])) *
                    (range[1] - range[0])
              ) / 2;
        const cx = chart.x(xValue, index);
        const cy = chart.y(numericY * animationProgress);
        return (
          <circle
            aria-label={`${getValueLabel(props.name ?? yKey)}: ${getValueLabel(yValue)}`}
            cx={cx}
            cy={cy}
            data-index={index}
            data-slot="chart-scatter-point"
            fill={props.fill ?? color}
            key={`scatter-${index}`}
            onClick={(event) => props.onClick?.(datum, index, event)}
            onFocus={() => showTooltipForMark(chart, index, cx, cy, datum)}
            onPointerEnter={() =>
              showTooltipForMark(chart, index, cx, cy, datum)
            }
            r={radius * animationProgress}
            role="button"
            stroke={props.stroke ?? "white"}
            strokeWidth={Number(props.strokeWidth ?? 1)}
            tabIndex={0}
          />
        );
      })}
    </g>
  );
}
Scatter.displayName = "Scatter";

type PieProps = SeriesSvgProps<SVGPathElement> & {
  cx?: number | string;
  cy?: number | string;
  endAngle?: number;
  innerRadius?: number | string;
  labelLine?: boolean;
  outerRadius?: number | string;
  paddingAngle?: number;
  startAngle?: number;
};

function Pie(props: PieProps) {
  const chart = useChartContext("Pie");
  if (isSeriesHidden(chart, props.dataKey)) {
    return null;
  }
  const series = findSeries(chart, "Pie", props as Record<string, unknown>);
  if (!series) {
    return null;
  }
  const { x: plotX, y: plotY, width, height } = chart.plot;
  const centerX = plotX + getPercent(props.cx ?? "50%", width);
  const centerY = plotY + getPercent(props.cy ?? "50%", height);
  const maxRadius = Math.min(width, height) / 2;
  const outerRadius = getPercent(props.outerRadius ?? "80%", maxRadius);
  const innerRadius = getPercent(props.innerRadius ?? 0, maxRadius);
  const startAngle = props.startAngle ?? 0;
  const endAngle = props.endAngle ?? 360;
  const total = series.data.reduce((sum, datum, index) => {
    const value = asNumber(getDataValue(datum, props.dataKey, index));
    return sum + Math.max(0, value ?? 0);
  }, 0);
  if (total <= 0) {
    return null;
  }
  const animationProgress = getAnimationProgress(
    chart,
    props as Record<string, unknown>
  );
  const cells = React.Children.toArray(props.children).filter((child) =>
    isElementOfType(child, Cell)
  );
  const labelListProps = getLabelListProps(props.children);
  let currentAngle = startAngle;
  return (
    <g data-series={String(props.dataKey)} data-slot="chart-pie">
      {series.data.map((datum, index) => {
        const value = Math.max(
          0,
          asNumber(getDataValue(datum, props.dataKey, index)) ?? 0
        );
        const sliceAngle =
          (value / total) * (endAngle - startAngle) * animationProgress;
        const pad = Math.min(
          Math.max(0, Number(props.paddingAngle ?? 0)) * animationProgress,
          Math.abs(sliceAngle)
        );
        const sliceStart = currentAngle + pad / 2;
        const sliceEnd = currentAngle + sliceAngle - pad / 2;
        currentAngle += sliceAngle;
        if (value === 0 || sliceEnd === sliceStart) {
          return null;
        }
        const cell = cells[index];
        const cellProps = isElementOfType(cell, Cell) ? cell.props : {};
        const color =
          (cellProps.fill as string | undefined) ??
          (datum.fill as string | undefined) ??
          chartColor(props as Record<string, unknown>, index);
        const midAngle = (sliceStart + sliceEnd) / 2;
        const labelRadius =
          labelListProps.position === "outside"
            ? outerRadius + (labelListProps.offset ?? 10)
            : (innerRadius + outerRadius) / 2;
        const labelPoint = getPoint(
          centerX,
          centerY,
          labelRadius * animationProgress,
          midAngle
        );
        const labelKey =
          labelListProps.dataKey ??
          (isDataKey(props.name) ? props.name : undefined);
        const labelValue = labelKey
          ? getDataValue(datum, labelKey, index)
          : value;
        const animatedLabelValue =
          labelKey === props.dataKey && typeof labelValue === "number"
            ? labelValue * animationProgress
            : labelValue;
        const handleEnter = () =>
          showTooltipForMark(chart, index, labelPoint.x, labelPoint.y, datum);
        const shape = props.shape;
        return (
          <g key={`pie-${index}`}>
            {typeof shape === "function" ? (
              React.createElement(shape, {
                cx: centerX,
                cy: centerY,
                datum,
                endAngle: sliceEnd,
                fill: color,
                index,
                innerRadius,
                outerRadius,
                startAngle: sliceStart,
                value,
              })
            ) : (
              <path
                aria-label={`${getValueLabel(props.name ?? props.dataKey)}: ${value}`}
                className="chart-pie-slice"
                d={getArcPath(
                  centerX,
                  centerY,
                  innerRadius,
                  outerRadius,
                  sliceStart,
                  sliceEnd
                )}
                data-index={index}
                data-slot="chart-pie-slice"
                fill={color}
                onClick={(event) => props.onClick?.(datum, index, event)}
                onFocus={handleEnter}
                onPointerEnter={handleEnter}
                role="button"
                stroke={props.stroke ?? "var(--background, white)"}
                strokeWidth={props.strokeWidth ?? 1}
                tabIndex={0}
              />
            )}
            {(props.label || labelListProps.dataKey) && (
              <text
                fill={labelListProps.fill ?? "var(--foreground, #18181b)"}
                fontSize={labelListProps.fontSize ?? 11}
                textAnchor={
                  labelListProps.position === "outside"
                    ? labelPoint.x < centerX
                      ? "end"
                      : "start"
                    : "middle"
                }
                x={labelPoint.x}
                y={labelPoint.y}
              >
                {labelListProps.formatter
                  ? labelListProps.formatter(animatedLabelValue, index)
                  : typeof props.label === "function"
                    ? getValueLabel(
                        props.label({
                          ...datum,
                          cx: centerX,
                          cy: centerY,
                          endAngle: sliceEnd,
                          index,
                          midAngle,
                          name: getDataValue(
                            datum,
                            props.name as DataKey,
                            index
                          ),
                          percent: value / total,
                          startAngle: sliceStart,
                          value: value * animationProgress,
                        })
                      )
                    : getValueLabel(animatedLabelValue)}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}
Pie.displayName = "Pie";

type RadarProps = SeriesSvgProps<SVGPolygonElement> & {
  angle?: number;
};

function Radar(props: RadarProps) {
  const chart = useChartContext("Radar");
  if (isSeriesHidden(chart, props.dataKey)) {
    return null;
  }
  const series = findSeries(chart, "Radar", props as Record<string, unknown>);
  if (!series) {
    return null;
  }
  const cx = chart.plot.x + chart.plot.width / 2;
  const cy = chart.plot.y + chart.plot.height / 2;
  const radius = Math.max(
    0,
    Math.min(chart.plot.width, chart.plot.height) / 2 - 18
  );
  const values = series.data.map(
    (datum, index) => asNumber(getDataValue(datum, props.dataKey, index)) ?? 0
  );
  const animationProgress = getAnimationProgress(
    chart,
    props as Record<string, unknown>
  );
  const domain = getNumericDomain(
    values,
    Array.isArray(chart.yAxis.domain)
      ? (chart.yAxis.domain as AxisDomain)
      : undefined
  );
  const angleOffset = Number(props.angle ?? -90);
  const points = values.map((value, index) => {
    const normalized = (value - domain[0]) / (domain[1] - domain[0]);
    const point = getPoint(
      cx,
      cy,
      Math.max(0, normalized) * radius * animationProgress,
      angleOffset + (index * 360) / Math.max(1, values.length)
    );
    return { ...point, index, value };
  });
  const color = chartColor(props as Record<string, unknown>, series.index);
  return (
    <g data-series={String(props.dataKey)}>
      <polygon
        aria-label={`${getValueLabel(props.name ?? props.dataKey)} chart`}
        data-slot="chart-radar"
        fill={props.fill ?? color}
        fillOpacity={props.fillOpacity ?? 0.25}
        onFocus={() => {
          const point = points[0];
          if (point) {
            showTooltipForMark(
              chart,
              point.index,
              point.x,
              point.y,
              series.data[point.index]
            );
          }
        }}
        onPointerEnter={() => {
          const point = points[0];
          if (point) {
            showTooltipForMark(
              chart,
              point.index,
              point.x,
              point.y,
              series.data[point.index]
            );
          }
        }}
        points={points.map((point) => `${point.x},${point.y}`).join(" ")}
        role="button"
        stroke={props.stroke ?? color}
        strokeWidth={props.strokeWidth ?? 2}
        tabIndex={0}
      />
      {props.dot !== false &&
        points.map((point) => (
          <circle
            cx={point.x}
            cy={point.y}
            data-index={point.index}
            fill={props.fill ?? color}
            key={`radar-dot-${point.index}`}
            onClick={(event) =>
              props.onClick?.(
                series.data[point.index] ?? {},
                point.index,
                event
              )
            }
            onFocus={() =>
              showTooltipForMark(
                chart,
                point.index,
                point.x,
                point.y,
                series.data[point.index]
              )
            }
            onPointerEnter={() =>
              showTooltipForMark(
                chart,
                point.index,
                point.x,
                point.y,
                series.data[point.index]
              )
            }
            r={3}
            role="button"
            stroke={props.stroke ?? color}
            tabIndex={0}
          />
        ))}
    </g>
  );
}
Radar.displayName = "Radar";

type RadialBarProps = SeriesSvgProps<SVGPathElement> & {
  background?: boolean | string;
  barSize?: number;
  cornerRadius?: number | string;
  endAngle?: number;
  innerRadius?: number | string;
  startAngle?: number;
};

function RadialBar(props: RadialBarProps) {
  const chart = useChartContext("RadialBar");
  if (isSeriesHidden(chart, props.dataKey)) {
    return null;
  }
  const series = findSeries(
    chart,
    "RadialBar",
    props as Record<string, unknown>
  );
  if (!series) {
    return null;
  }
  const cx = chart.plot.x + chart.plot.width / 2;
  const cy = chart.plot.y + chart.plot.height / 2;
  const maxRadius = Math.min(chart.plot.width, chart.plot.height) / 2;
  const inner = getPercent(props.innerRadius ?? "20%", maxRadius);
  const start = props.startAngle ?? 90;
  const end = props.endAngle ?? -270;
  const animationProgress = getAnimationProgress(
    chart,
    props as Record<string, unknown>
  );
  const total = series.data.reduce(
    (sum, datum, index) =>
      sum +
      Math.max(0, asNumber(getDataValue(datum, props.dataKey, index)) ?? 0),
    0
  );
  const barSize = props.barSize ?? 14;
  const color = chartColor(props as Record<string, unknown>, series.index);
  let currentAngle = start;
  return (
    <g data-series={String(props.dataKey)} data-slot="chart-radial-bar">
      {series.data.map((datum, index) => {
        const value = Math.max(
          0,
          asNumber(getDataValue(datum, props.dataKey, index)) ?? 0
        );
        const segmentAngle =
          total > 0 ? (((end - start) * value) / total) * animationProgress : 0;
        const outer =
          inner + (index + 1) * (barSize + Number(props.barGap ?? 2));
        const innerRadius = outer - barSize;
        const pathStart = currentAngle;
        const pathEnd = currentAngle + segmentAngle;
        currentAngle = pathEnd;
        const point = getPoint(cx, cy, outer, (pathStart + pathEnd) / 2);
        return (
          <g key={`radial-bar-${index}`}>
            {props.background && (
              <path
                d={getArcPath(cx, cy, innerRadius, outer, start, end)}
                fill={
                  typeof props.background === "string"
                    ? props.background
                    : "var(--muted, #e4e4e7)"
                }
              />
            )}
            <path
              aria-label={`${getValueLabel(props.name ?? props.dataKey)}: ${value}`}
              d={getArcPath(cx, cy, innerRadius, outer, pathStart, pathEnd)}
              data-index={index}
              data-slot="chart-radial-bar-item"
              fill={(datum.fill as string | undefined) ?? color}
              onClick={(event) => props.onClick?.(datum, index, event)}
              onFocus={() =>
                showTooltipForMark(chart, index, point.x, point.y, datum)
              }
              onPointerEnter={() =>
                showTooltipForMark(chart, index, point.x, point.y, datum)
              }
              role="button"
              stroke={props.stroke ?? "none"}
              tabIndex={0}
            />
          </g>
        );
      })}
    </g>
  );
}
RadialBar.displayName = "RadialBar";

type FunnelProps = SeriesSvgProps<SVGPathElement> & {
  align?: "center" | "left" | "right";
  lastShapeType?: "rectangle" | "trapezoid";
};

function Funnel(props: FunnelProps) {
  const chart = useChartContext("Funnel");
  if (isSeriesHidden(chart, props.dataKey)) {
    return null;
  }
  const series = findSeries(chart, "Funnel", props as Record<string, unknown>);
  if (!series) {
    return null;
  }
  const values = series.data.map((datum, index) =>
    Math.max(0, asNumber(getDataValue(datum, props.dataKey, index)) ?? 0)
  );
  const maxValue = Math.max(1, ...values);
  const segmentHeight = chart.plot.height / Math.max(1, series.data.length);
  const maxWidth = chart.plot.width * 0.9;
  const color = chartColor(props as Record<string, unknown>, series.index);
  const labelListProps = getLabelListProps(props.children);
  const animationProgress = getAnimationProgress(
    chart,
    props as Record<string, unknown>
  );
  const labelDataKey =
    labelListProps.dataKey ??
    (isDataKey(props.name) ? props.name : props.dataKey);
  return (
    <g data-series={String(props.dataKey)} data-slot="chart-funnel">
      {series.data.map((datum, index) => {
        const value = values[index];
        const nextValue = values[index + 1] ?? value;
        const topWidth = (value / maxValue) * maxWidth * animationProgress;
        const bottomWidth =
          (nextValue / maxValue) * maxWidth * animationProgress;
        const centerX = chart.plot.x + chart.plot.width / 2;
        const y = chart.plot.y + index * segmentHeight;
        const x1 = centerX - topWidth / 2;
        const x2 = centerX + topWidth / 2;
        const x3 = centerX + bottomWidth / 2;
        const x4 = centerX - bottomWidth / 2;
        const path = `M ${x1} ${y} L ${x2} ${y} L ${x3} ${y + segmentHeight} L ${x4} ${y + segmentHeight} Z`;
        const point = { x: centerX, y: y + segmentHeight / 2 };
        return (
          <g key={`funnel-${index}`}>
            <path
              aria-label={`${getValueLabel(props.name ?? props.dataKey)}: ${value}`}
              d={path}
              data-index={index}
              data-slot="chart-funnel-item"
              fill={
                (datum.fill as string | undefined) ??
                `var(--chart-${(index % 5) + 1}, ${color})`
              }
              onClick={(event) => props.onClick?.(datum, index, event)}
              onFocus={() =>
                showTooltipForMark(chart, index, point.x, point.y, datum)
              }
              onPointerEnter={() =>
                showTooltipForMark(chart, index, point.x, point.y, datum)
              }
              role="button"
              stroke={props.stroke ?? "var(--background, white)"}
              tabIndex={0}
            />
            {(props.label || labelListProps.dataKey) && (
              <text
                fill={labelListProps.fill ?? "var(--foreground, #18181b)"}
                fontSize={labelListProps.fontSize ?? 11}
                textAnchor={
                  labelListProps.position === "right" ? "start" : "middle"
                }
                x={
                  labelListProps.position === "right"
                    ? centerX + maxWidth / 2 + (labelListProps.offset ?? 8)
                    : point.x
                }
                y={point.y}
              >
                {labelListProps.formatter
                  ? labelListProps.formatter(
                      labelDataKey === props.dataKey
                        ? value * animationProgress
                        : (getDataValue(datum, labelDataKey, index) ?? value),
                      index
                    )
                  : getValueLabel(
                      labelDataKey === props.dataKey
                        ? value * animationProgress
                        : (getDataValue(datum, labelDataKey, index) ?? value)
                    )}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}
Funnel.displayName = "Funnel";

interface ChartTooltipProps {
  active?: boolean;
  content?:
    | React.ReactNode
    | ((props: ChartTooltipContentProps) => React.ReactNode);
  cursor?: boolean | React.ReactElement | Record<string, unknown>;
  filterNull?: boolean;
  includeHidden?: boolean;
  offset?: number;
  position?: { x?: number; y?: number };
  shared?: boolean;
  wrapperStyle?: React.CSSProperties;
}

function ChartTooltip({
  active,
  content,
  cursor = false,
  filterNull = true,
  offset = 12,
  position,
  wrapperStyle,
}: ChartTooltipProps) {
  const chart = useChartContext("ChartTooltip");
  const tooltip = chart.activeTooltip;
  const isActive = active ?? Boolean(tooltip);
  if (!(isActive && tooltip)) {
    return null;
  }
  const payload = filterNull
    ? tooltip.payload.filter(
        (item) => item.value !== null && item.value !== undefined
      )
    : tooltip.payload;
  const contentProps: ChartTooltipContentProps = {
    active: isActive,
    label: tooltip.label,
    payload,
  };
  let contentNode: React.ReactNode = <ChartTooltipContent {...contentProps} />;
  if (typeof content === "function") {
    contentNode = (
      content as (props: ChartTooltipContentProps) => React.ReactNode
    )(contentProps);
  } else if (React.isValidElement<ChartTooltipContentProps>(content)) {
    contentNode = React.cloneElement(content, contentProps);
  } else if (content !== undefined && content !== null) {
    contentNode = content as React.ReactNode;
  }
  const width = 240;
  const height = 140;
  const x = Math.max(
    0,
    Math.min(chart.width - width, position?.x ?? tooltip.x + offset)
  );
  const y = Math.max(
    0,
    Math.min(chart.height - height, position?.y ?? tooltip.y - height / 2)
  );
  return (
    <g data-slot="chart-tooltip-layer" pointerEvents="none">
      {cursor !== false && (
        <line
          stroke="var(--muted-foreground, #a1a1aa)"
          style={{
            transition:
              "x1 220ms cubic-bezier(0.4, 0, 0.2, 1), x2 220ms cubic-bezier(0.4, 0, 0.2, 1), stroke 220ms cubic-bezier(0.4, 0, 0.2, 1)",
          }}
          x1={tooltip.x}
          x2={tooltip.x}
          y1={chart.plot.y}
          y2={chart.plot.y + chart.plot.height}
        />
      )}
      <g
        data-slot="chart-tooltip-position"
        style={{
          transform: `translate(${x}px, ${y}px)`,
          transition: "transform 220ms cubic-bezier(0.4, 0, 0.2, 1)",
        }}
      >
        <foreignObject
          height={height}
          style={wrapperStyle}
          width={width}
          x={0}
          y={0}
        >
          <div className="h-full w-full" style={{ pointerEvents: "none" }}>
            {contentNode}
          </div>
        </foreignObject>
      </g>
    </g>
  );
}

interface ChartLegendProps {
  align?: "center" | "left" | "right";
  content?:
    | React.ReactNode
    | ((props: ChartLegendContentProps) => React.ReactNode);
  height?: number;
  layout?: "horizontal" | "vertical";
  verticalAlign?: "bottom" | "middle" | "top";
  wrapperStyle?: React.CSSProperties;
}

function ChartLegend({
  align = "center",
  content,
  height = 36,
  layout = "horizontal",
  verticalAlign = "bottom",
  wrapperStyle,
}: ChartLegendProps) {
  const chart = useChartContext("ChartLegend");
  const payload = chart.series
    .filter((series) => series.props.dataKey !== undefined)
    .map((series) => ({
      color: chartColor(series.props, series.index),
      dataKey: String(series.props.dataKey),
      value:
        (series.props.name as React.ReactNode) ?? String(series.props.dataKey),
    }));
  const contentProps = { payload };
  const contentNode =
    typeof content === "function"
      ? content(contentProps)
      : React.isValidElement<Record<string, unknown>>(content)
        ? React.cloneElement(content, contentProps)
        : (content ?? <ChartLegendContent {...contentProps} />);
  const x =
    align === "left"
      ? chart.plot.x
      : align === "right"
        ? chart.plot.x + chart.plot.width - 240
        : chart.plot.x + (chart.plot.width - 240) / 2;
  const y =
    verticalAlign === "top"
      ? 0
      : verticalAlign === "middle"
        ? chart.plot.y + chart.plot.height / 2
        : chart.height - height - (chart.rootProps.hasBrush ? 36 : 0);
  return (
    <foreignObject height={height} style={wrapperStyle} width={240} x={x} y={y}>
      <div
        className={`flex h-full w-full items-center ${
          layout === "vertical" ? "flex-col" : "flex-row"
        }`}
      >
        {contentNode}
      </div>
    </foreignObject>
  );
}

function Brush({
  dataKey,
  height = 36,
  onChange,
  travellerWidth = 6,
}: {
  dataKey?: DataKey;
  endIndex?: number;
  height?: number;
  onChange?: (range: { startIndex: number; endIndex: number }) => void;
  startIndex?: number;
  travellerWidth?: number;
  children?: React.ReactNode;
}) {
  const chart = useChartContext("Brush");
  const activeRange = chart.brushRange;
  const count = Math.max(1, chart.chartData.length);
  const trackY = chart.height - height;
  const trackX = chart.plot.x;
  const trackWidth = chart.plot.width;
  const pointWidth = trackWidth / count;
  const [dragState, setDragState] = React.useState<{
    anchor: number;
    mode: "end" | "select" | "start";
  } | null>(null);
  const toIndex = (event: React.PointerEvent<SVGRectElement>) => {
    const bounds = event.currentTarget.ownerSVGElement?.getBoundingClientRect();
    if (!bounds || bounds.width <= 0) {
      return 0;
    }
    const localX = ((event.clientX - bounds.left) / bounds.width) * chart.width;
    return Math.max(
      0,
      Math.min(count - 1, Math.floor((localX - trackX) / pointWidth))
    );
  };
  const changeRange = (start: number, end: number) => {
    const boundedStart = Math.max(0, Math.min(count - 1, start));
    const boundedEnd = Math.max(0, Math.min(count - 1, end));
    const next: [number, number] = [
      Math.min(boundedStart, boundedEnd),
      Math.max(boundedStart, boundedEnd),
    ];
    chart.setBrushRange(next);
    onChange?.({ endIndex: next[1], startIndex: next[0] });
  };
  const labels = chart.chartData.map((datum, index) =>
    getValueLabel(getDataValue(datum, dataKey, index))
  );
  return (
    <g aria-label="Chart range selector" data-slot="chart-brush">
      <rect
        fill="var(--muted, #f4f4f5)"
        height={height - travellerWidth}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          const index = toIndex(event);
          setDragState({ anchor: index, mode: "select" });
          changeRange(index, index);
        }}
        onPointerMove={(event) => {
          if (dragState && event.buttons !== 0) {
            changeRange(dragState.anchor, toIndex(event));
          }
        }}
        onPointerUp={() => setDragState(null)}
        rx={3}
        width={trackWidth}
        x={trackX}
        y={trackY}
      />
      <g fill="var(--muted-foreground, #71717a)" fontSize="8">
        {chart.chartData.map((_, index) =>
          index % Math.ceil(count / 18) === 0 ? (
            <text
              key={`brush-label-${index}`}
              textAnchor="middle"
              x={trackX + (index + 0.5) * pointWidth}
              y={trackY + height / 2}
            >
              {labels[index]}
            </text>
          ) : null
        )}
      </g>
      <rect
        fill="var(--chart-1, #6366f1)"
        fillOpacity={0.18}
        height={height - travellerWidth}
        width={Math.max(
          pointWidth,
          (activeRange[1] - activeRange[0] + 1) * pointWidth
        )}
        x={trackX + activeRange[0] * pointWidth}
        y={trackY}
      />
      <rect
        aria-label="Start of chart range"
        aria-valuemax={count - 1}
        aria-valuemin={0}
        aria-valuenow={activeRange[0]}
        cursor="ew-resize"
        fill="var(--chart-1, #6366f1)"
        height={height}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            event.stopPropagation();
            const offset = event.key === "ArrowLeft" ? -1 : 1;
            changeRange(activeRange[0] + offset, activeRange[1]);
          }
        }}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          setDragState({ anchor: activeRange[1], mode: "start" });
        }}
        onPointerMove={(event) => {
          if (dragState?.mode === "start" && event.buttons !== 0) {
            changeRange(toIndex(event), activeRange[1]);
          }
        }}
        onPointerUp={() => setDragState(null)}
        role="slider"
        rx={2}
        tabIndex={0}
        width={travellerWidth}
        x={trackX + activeRange[0] * pointWidth - travellerWidth / 2}
        y={trackY}
      />
      <rect
        aria-label="End of chart range"
        aria-valuemax={count - 1}
        aria-valuemin={0}
        aria-valuenow={activeRange[1]}
        cursor="ew-resize"
        fill="var(--chart-1, #6366f1)"
        height={height}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            event.stopPropagation();
            const offset = event.key === "ArrowLeft" ? -1 : 1;
            changeRange(activeRange[0], activeRange[1] + offset);
          }
        }}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          setDragState({ anchor: activeRange[0], mode: "end" });
        }}
        onPointerMove={(event) => {
          if (dragState?.mode === "end" && event.buttons !== 0) {
            changeRange(activeRange[0], toIndex(event));
          }
        }}
        onPointerUp={() => setDragState(null)}
        role="slider"
        rx={2}
        tabIndex={0}
        width={travellerWidth}
        x={trackX + (activeRange[1] + 1) * pointWidth - travellerWidth / 2}
        y={trackY}
      />
    </g>
  );
}

function ReferenceLine({
  x,
  y,
  stroke = "var(--destructive, #ef4444)",
  strokeDasharray = "4 4",
  label,
}: {
  label?: React.ReactNode;
  stroke?: string;
  strokeDasharray?: string;
  x?: unknown;
  y?: number;
}) {
  const chart = useChartContext("ReferenceLine");
  const horizontal = y !== undefined;
  const coordinate = horizontal ? chart.y(y) : chart.x(x, 0);
  return (
    <g data-slot="chart-reference-line">
      {horizontal ? (
        <line
          stroke={stroke}
          strokeDasharray={strokeDasharray}
          x1={chart.plot.x}
          x2={chart.plot.x + chart.plot.width}
          y1={coordinate}
          y2={coordinate}
        />
      ) : (
        <line
          stroke={stroke}
          strokeDasharray={strokeDasharray}
          x1={coordinate}
          x2={coordinate}
          y1={chart.plot.y}
          y2={chart.plot.y + chart.plot.height}
        />
      )}
      {label && (
        <text
          fill={stroke}
          x={horizontal ? chart.plot.x + 4 : coordinate + 4}
          y={horizontal ? coordinate - 4 : chart.plot.y + 12}
        >
          {label}
        </text>
      )}
    </g>
  );
}

function ReferenceDot({
  x,
  y,
  r = 4,
  fill = "var(--destructive, #ef4444)",
}: {
  fill?: string;
  r?: number;
  x: unknown;
  y: number;
}) {
  const chart = useChartContext("ReferenceDot");
  return (
    <circle
      cx={chart.x(x, 0)}
      cy={chart.y(y)}
      data-slot="chart-reference-dot"
      fill={fill}
      r={r}
    />
  );
}

function ReferenceArea({
  x1,
  x2,
  y1,
  y2,
  fill = "var(--chart-1, #6366f1)",
  fillOpacity = 0.12,
}: {
  fill?: string;
  fillOpacity?: number;
  x1?: unknown;
  x2?: unknown;
  y1?: number;
  y2?: number;
}) {
  const chart = useChartContext("ReferenceArea");
  const left = x1 === undefined ? chart.plot.x : chart.x(x1, 0);
  const right =
    x2 === undefined
      ? chart.plot.x + chart.plot.width
      : chart.x(x2, chart.chartData.length - 1);
  const top = y2 === undefined ? chart.plot.y : chart.y(y2);
  const bottom =
    y1 === undefined ? chart.plot.y + chart.plot.height : chart.y(y1);
  return (
    <rect
      data-slot="chart-reference-area"
      fill={fill}
      fillOpacity={fillOpacity}
      height={Math.abs(bottom - top)}
      width={Math.abs(right - left)}
      x={Math.min(left, right)}
      y={Math.min(top, bottom)}
    />
  );
}

function Label({
  value,
  position = "inside",
  x,
  y,
  offset = 5,
}: {
  offset?: number;
  position?: string;
  value?: React.ReactNode;
  x?: number;
  y?: number;
}) {
  if (value === undefined) {
    return null;
  }
  return (
    <text
      data-slot="chart-label"
      textAnchor="middle"
      x={x}
      y={position === "top" && y !== undefined ? y - offset : y}
    >
      {value}
    </text>
  );
}

interface LabelListProps {
  dataKey?: DataKey;
  fill?: string;
  fontSize?: number;
  formatter?: (value: unknown, index: number) => React.ReactNode;
  offset?: number;
  position?: string;
}

function LabelList(_props: LabelListProps) {
  useChartContext("LabelList");
  return null;
}

function getLabelListProps(children: React.ReactNode): LabelListProps {
  const child = React.Children.toArray(children).find((item) =>
    isElementOfType(item, LabelList)
  );
  return isElementOfType(child, LabelList) ? child.props : {};
}

function ErrorBar({
  dataKey,
  direction = "y",
  stroke = "var(--foreground, #18181b)",
  width = 6,
}: {
  dataKey?: DataKey;
  direction?: "x" | "y";
  stroke?: string;
  width?: number;
}) {
  const chart = useChartContext("ErrorBar");
  if (!dataKey) {
    return null;
  }
  return (
    <g data-slot="chart-error-bars" stroke={stroke}>
      {chart.chartData.map((datum, index) => {
        const range = getDataValue(datum, dataKey, index);
        if (!Array.isArray(range) || range.length < 2) {
          return null;
        }
        const low = asNumber(range[0]);
        const high = asNumber(range[1]);
        if (low === undefined || high === undefined) {
          return null;
        }
        if (direction === "y") {
          const x = chart.x(
            getDataValue(
              datum,
              chart.xAxis.dataKey as DataKey | undefined,
              index
            ),
            index
          );
          const y1 = chart.y(low);
          const y2 = chart.y(high);
          return (
            <g key={`error-${index}`}>
              <line x1={x} x2={x} y1={y1} y2={y2} />
              <line x1={x - width / 2} x2={x + width / 2} y1={y1} y2={y1} />
              <line x1={x - width / 2} x2={x + width / 2} y1={y2} y2={y2} />
            </g>
          );
        }
        const y = chart.y(
          getDataValue(datum, chart.yAxis.dataKey as DataKey | undefined, index)
        );
        const x1 = chart.x(low, index);
        const x2 = chart.x(high, index);
        return (
          <g key={`error-${index}`}>
            <line x1={x1} x2={x2} y1={y} y2={y} />
            <line x1={x1} x2={x1} y1={y - width / 2} y2={y + width / 2} />
            <line x1={x2} x2={x2} y1={y - width / 2} y2={y + width / 2} />
          </g>
        );
      })}
    </g>
  );
}

function Customized({
  component,
}: {
  component: React.ReactNode | React.ComponentType<Record<string, unknown>>;
}) {
  const chart = useChartContext("Customized");
  if (typeof component === "function") {
    return React.createElement(component, {
      height: chart.height,
      width: chart.width,
    });
  }
  return component;
}

function Cell(_props: Record<string, unknown>) {
  return null;
}
Cell.displayName = "Cell";

interface ChartTheme {
  colors?: string[];
  mode?: "dark" | "light" | "auto";
}

const RechartsThemeContext = React.createContext<ChartTheme>({ mode: "auto" });

function RechartsThemeProvider({
  children,
  theme,
}: {
  children?: React.ReactNode;
  theme: ChartTheme;
}) {
  return (
    <RechartsThemeContext.Provider value={theme}>
      {children}
    </RechartsThemeContext.Provider>
  );
}

function useRechartsTheme() {
  return React.useContext(RechartsThemeContext);
}

const lightPalette = [
  "var(--chart-1, #6366f1)",
  "var(--chart-2, #22c55e)",
  "var(--chart-3, #f59e0b)",
  "var(--chart-4, #ec4899)",
  "var(--chart-5, #06b6d4)",
];
const darkPalette = [
  "var(--chart-1, #818cf8)",
  "var(--chart-2, #4ade80)",
  "var(--chart-3, #fbbf24)",
  "var(--chart-4, #f472b6)",
  "var(--chart-5, #22d3ee)",
];
const lightTheme: ChartTheme = { colors: lightPalette, mode: "light" };
const darkTheme: ChartTheme = { colors: darkPalette, mode: "dark" };
const autoTheme: ChartTheme = { colors: lightPalette, mode: "auto" };
const emptyTheme: ChartTheme = { colors: [], mode: "auto" };
const autoPalette = lightPalette;

interface RechartsGradientStop {
  color: string;
  offset: number | string;
  opacity?: number;
}

interface RechartsLinearGradient {
  id: string;
  stops: RechartsGradientStop[];
  x1?: string;
  x2?: string;
  y1?: string;
  y2?: string;
}

interface RechartsPattern {
  children?: React.ReactNode;
  height?: number;
  id: string;
  patternUnits?: "objectBoundingBox" | "userSpaceOnUse";
  width?: number;
}

function linearGradient({
  id,
  stops,
  x1 = "0%",
  x2 = "0%",
  y1 = "0%",
  y2 = "100%",
}: RechartsLinearGradient) {
  return (
    <linearGradient id={id} x1={x1} x2={x2} y1={y1} y2={y2}>
      {stops.map((stop, index) => (
        <stop
          key={`${id}-${index}`}
          offset={
            typeof stop.offset === "number"
              ? `${stop.offset * 100}%`
              : stop.offset
          }
          stopColor={stop.color}
          stopOpacity={stop.opacity}
        />
      ))}
    </linearGradient>
  );
}

function pattern({
  children,
  height = 8,
  id,
  patternUnits = "userSpaceOnUse",
  width = 8,
}: RechartsPattern) {
  return (
    <pattern height={height} id={id} patternUnits={patternUnits} width={width}>
      {children}
    </pattern>
  );
}

const gradients = { linearGradient };
const patterns = { pattern };

function Layer(props: React.SVGProps<SVGGElement>) {
  return <g {...props} />;
}

function Rectangle({
  radius = 0,
  ...props
}: React.SVGProps<SVGRectElement> & { radius?: number | number[] }) {
  const resolvedRadius = Array.isArray(radius) ? Math.min(...radius) : radius;
  return <rect rx={resolvedRadius} {...props} />;
}

function Sector({
  cx = 0,
  cy = 0,
  innerRadius = 0,
  outerRadius = 0,
  startAngle = 0,
  endAngle = 0,
  ...props
}: React.SVGProps<SVGPathElement> & {
  cx?: number;
  cy?: number;
  endAngle?: number;
  innerRadius?: number;
  outerRadius?: number;
  startAngle?: number;
}) {
  return (
    <path
      d={getArcPath(cx, cy, innerRadius, outerRadius, startAngle, endAngle)}
      {...props}
    />
  );
}

function Text({
  children,
  textAnchor = "start",
  ...props
}: React.SVGProps<SVGTextElement>) {
  return (
    <text textAnchor={textAnchor} {...props}>
      {children}
    </text>
  );
}

function Dot({
  cx = 0,
  cy = 0,
  r = 3,
  ...props
}: React.SVGProps<SVGCircleElement> & {
  cx?: number;
  cy?: number;
  r?: number;
}) {
  return <circle cx={cx} cy={cy} r={r} {...props} />;
}

function Cross({
  x = 0,
  y = 0,
  size = 4,
  ...props
}: React.SVGProps<SVGPathElement> & { size?: number; x?: number; y?: number }) {
  return (
    <path
      d={`M ${x - size} ${y - size} L ${x + size} ${y + size} M ${x - size} ${y + size} L ${x + size} ${y - size}`}
      {...props}
    />
  );
}

function Curve({
  points = [],
  type = "linear",
  ...props
}: Omit<React.SVGProps<SVGPathElement>, "points"> & {
  points?: Array<{ x: number; y: number }>;
  type?: "linear" | "step" | "stepAfter" | "stepBefore";
}) {
  const path = points
    .map((point, index) => {
      if (index === 0) {
        return `M ${point.x} ${point.y}`;
      }
      const previous = points[index - 1];
      if (!previous) {
        return "";
      }
      if (type === "step" || type === "stepAfter") {
        return `H ${point.x} V ${point.y}`;
      }
      if (type === "stepBefore") {
        return `V ${point.y} H ${point.x}`;
      }
      return `L ${point.x} ${point.y}`;
    })
    .join(" ");
  return <path d={path} {...props} />;
}

function Symbols({
  cx = 0,
  cy = 0,
  size = 64,
  type = "circle",
  ...props
}: React.SVGProps<SVGPathElement> & {
  cx?: number;
  cy?: number;
  size?: number;
  type?:
    | "circle"
    | "cross"
    | "diamond"
    | "square"
    | "star"
    | "triangle"
    | "wye";
}) {
  const radius = Math.sqrt(size / Math.PI);
  let path: string;
  if (type === "square") {
    path = `M ${cx - radius} ${cy - radius} h ${radius * 2} v ${radius * 2} h ${-radius * 2} Z`;
  } else if (type === "diamond") {
    path = `M ${cx} ${cy - radius * 1.4} L ${cx + radius} ${cy} L ${cx} ${cy + radius * 1.4} L ${cx - radius} ${cy} Z`;
  } else if (type === "triangle") {
    path = `M ${cx} ${cy - radius * 1.3} L ${cx + radius} ${cy + radius} L ${cx - radius} ${cy + radius} Z`;
  } else if (type === "cross") {
    path = `M ${cx - radius} ${cy - radius} L ${cx + radius} ${cy + radius} M ${cx - radius} ${cy + radius} L ${cx + radius} ${cy - radius}`;
  } else if (type === "star") {
    const points = Array.from({ length: 10 }, (_, index) => {
      const angle = -Math.PI / 2 + (index * Math.PI) / 5;
      const r = index % 2 === 0 ? radius * 1.3 : radius * 0.55;
      return `${cx + Math.cos(angle) * r},${cy + Math.sin(angle) * r}`;
    });
    path = `M ${points.join(" L ")} Z`;
  } else {
    const points = Array.from({ length: 16 }, (_, index) => {
      const angle = (index * Math.PI) / 8;
      return `${cx + Math.cos(angle) * radius},${cy + Math.sin(angle) * radius}`;
    });
    path =
      type === "wye"
        ? `M ${cx} ${cy} L ${points[2]} M ${cx} ${cy} L ${points[7]} M ${cx} ${cy} L ${points[13]}`
        : `M ${points.join(" L ")} Z`;
  }
  return <path d={path} {...props} />;
}

function Surface({
  children,
  height = 0,
  viewBox,
  width = 0,
  ...props
}: React.SVGProps<SVGSVGElement>) {
  const resolvedViewBox = viewBox ?? `0 0 ${width} ${height}`;
  return (
    <svg height={height} viewBox={resolvedViewBox} width={width} {...props}>
      {children}
    </svg>
  );
}

function Polygon({
  points = [],
  ...props
}: Omit<React.SVGProps<SVGPolygonElement>, "points"> & {
  points?: Array<number | { x: number; y: number }>;
}) {
  const pointsAttribute = points
    .map((point) =>
      typeof point === "number" ? point : `${point.x},${point.y}`
    )
    .join(" ");
  return <polygon points={pointsAttribute} {...props} />;
}

function Trapezoid({
  x = 0,
  y = 0,
  upperWidth = 0,
  lowerWidth = 0,
  height = 0,
  ...props
}: React.SVGProps<SVGPathElement> & {
  height?: number;
  lowerWidth?: number;
  upperWidth?: number;
  x?: number;
  y?: number;
}) {
  const center = x + upperWidth / 2;
  const path = `M ${x} ${y} L ${x + upperWidth} ${y} L ${center + lowerWidth / 2} ${y + height} L ${center - lowerWidth / 2} ${y + height} Z`;
  return <path d={path} {...props} />;
}

function useChartWidth(): number | null {
  const chart = React.useContext(ChartContext);
  return chart?.width ?? null;
}

function useChartHeight(): number | null {
  const chart = React.useContext(ChartContext);
  return chart?.height ?? null;
}

function useActiveTooltipLabel(): unknown {
  return React.useContext(ChartContext)?.activeTooltip?.label;
}

function useActiveTooltipDataPoints(): TooltipValue[] {
  return React.useContext(ChartContext)?.activeTooltip?.payload ?? [];
}

const Chart = ComposedChart;
const DefaultTooltipContent = ChartTooltipContent;

function getValueByDataKey(
  datum: ChartDatum,
  dataKey: DataKey | undefined,
  defaultValue?: unknown
): unknown {
  const value = getDataValue(datum, dataKey);
  return value === undefined ? defaultValue : value;
}

function getNiceTickValues(domain: [number, number], tickCount = 5): number[] {
  return getTickValues(domain, tickCount);
}

interface CursorDefinition {
  fill?: string;
  stroke?: string;
  strokeDasharray?: string;
}

interface SankeyNodeProps extends ChartDatum {
  height: number;
  index: number;
  payload: SankeyNode;
  value: number;
  width: number;
  x: number;
  y: number;
}

type RechartsFill = string | RechartsLinearGradient | RechartsPattern;
type WithFillObject<T> = T & { fill?: RechartsFill };
type TooltipTrigger = "click" | "hover";
type Margin = ChartMargin;

export type {
  ActiveTooltip,
  AxisDomain,
  BaseSeriesProps,
  CartesianAxisComponentProps,
  ChartConfig,
  ChartDatum,
  ChartMargin,
  ChartTheme,
  CursorDefinition,
  DataKey,
  Margin,
  RechartsFill,
  RechartsGradientStop,
  RechartsLinearGradient,
  RechartsPattern,
  SankeyData,
  SankeyLink,
  SankeyNode,
  SankeyNodeProps,
  SunburstData,
  TooltipTrigger,
  TooltipValue,
  WithFillObject,
};
export {
  Area,
  AreaChart,
  autoPalette,
  autoTheme,
  Bar,
  BarChart,
  Brush,
  CartesianGrid,
  Cell,
  Chart,
  ChartContainer,
  ChartLegend as Legend,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip as Tooltip,
  ChartTooltip,
  ChartTooltipContent,
  ComposedChart,
  Cross,
  Curve,
  Customized,
  DefaultTooltipContent,
  Dot,
  darkPalette,
  darkTheme,
  ErrorBar,
  emptyTheme,
  Funnel,
  FunnelChart,
  getNiceTickValues,
  getValueByDataKey,
  gradients,
  Label,
  LabelList,
  Layer,
  Line,
  LineChart,
  lightPalette,
  lightTheme,
  linearGradient,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Polygon,
  pattern,
  patterns,
  Radar,
  RadarChart,
  RadialBar,
  RadialBarChart,
  RechartsThemeProvider,
  Rectangle,
  ReferenceArea,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Sankey,
  Scatter,
  ScatterChart,
  Sector,
  SunburstChart,
  Surface,
  Symbols,
  Text,
  Trapezoid,
  Treemap,
  useActiveTooltipDataPoints,
  useActiveTooltipLabel,
  useChartHeight,
  useChartWidth,
  useRechartsTheme,
  XAxis,
  YAxis,
  ZAxis,
};

interface TreemapProps extends Omit<CartesianChartProps, "data" | "type"> {
  aspectRatio?: number;
  children?: React.ReactNode;
  data?: readonly ChartDatum[];
  dataKey?: DataKey;
  fill?: string;
  nameKey?: DataKey;
  padding?: number;
  stroke?: string;
  type?: "flat" | "nest";
}

function Treemap(props: TreemapProps) {
  return <ChartFrame chartFamily="treemap" {...props} />;
}

interface SankeyNode extends ChartDatum {
  name?: string;
  value?: number;
}

interface SankeyLink extends ChartDatum {
  source: number | string | SankeyNode;
  target: number | string | SankeyNode;
  value: number;
}

interface SankeyData extends ChartDatum {
  links: SankeyLink[];
  nodes: SankeyNode[];
}

interface SankeyProps extends Omit<CartesianChartProps, "data"> {
  align?: "center" | "justify" | "left" | "right";
  data: SankeyData;
  iterations?: number;
  link?:
    | React.ReactNode
    | ((props: Record<string, unknown>) => React.ReactNode);
  linkCurvature?: number;
  node?:
    | React.ReactNode
    | ((props: Record<string, unknown>) => React.ReactNode);
  nodeColor?: string;
  nodePadding?: number;
  nodeWidth?: number;
}

function Sankey({ data, ...props }: SankeyProps) {
  return (
    <ChartFrame
      chartFamily="sankey"
      data={[data]}
      {...(props as CartesianChartProps)}
    />
  );
}

interface SunburstData extends ChartDatum {
  children?: SunburstData[];
  name?: string;
  value?: number;
}

interface SunburstChartProps extends Omit<CartesianChartProps, "data"> {
  data: SunburstData;
  endAngle?: number;
  innerRadius?: number | string;
  startAngle?: number;
}

function SunburstChart({ data, ...props }: SunburstChartProps) {
  return (
    <ChartFrame
      chartFamily="sunburst"
      data={[data]}
      {...(props as CartesianChartProps)}
    />
  );
}

function getNodeValue(node: ChartDatum, key: DataKey | undefined): number {
  const ownValue = asNumber(getDataValue(node, key));
  if (ownValue !== undefined) {
    return Math.max(0, ownValue);
  }
  const children = Array.isArray(node.children)
    ? (node.children as ChartDatum[])
    : [];
  return children.reduce((sum, child) => sum + getNodeValue(child, key), 0);
}

function TreemapMarks({
  onMarkEnter,
}: {
  onMarkEnter: (
    index: number,
    x: number,
    y: number,
    datum?: ChartDatum
  ) => void;
}) {
  const chart = useChartContext("Treemap");
  const rootProps = chart.rootProps;
  const animationProgress = getAnimationProgress(chart, rootProps);
  const data = chart.chartData;
  const dataKey = (rootProps.dataKey as DataKey | undefined) ?? "value";
  const nameKey = (rootProps.nameKey as DataKey | undefined) ?? "name";
  const padding = Math.max(0, Number(rootProps.padding ?? 2));
  const aspectRatio = Math.max(
    1,
    Number(rootProps.aspectRatio ?? (1 + Math.sqrt(5)) / 2)
  );
  const rootValue = data.reduce(
    (sum, node) => sum + getNodeValue(node, dataKey),
    0
  );
  if (rootValue <= 0) {
    return null;
  }
  const rectangles: Array<{
    datum: ChartDatum;
    depth: number;
    index: number;
    value: number;
    x: number;
    y: number;
    width: number;
    height: number;
  }> = [];
  let nextIndex = 0;
  const layout = (
    nodes: ChartDatum[],
    rect: { x: number; y: number; width: number; height: number },
    depth: number
  ) => {
    const weighted = nodes
      .map((datum) => ({
        datum,
        value: getNodeValue(datum, dataKey),
      }))
      .filter((item) => item.value > 0);
    const total = weighted.reduce((sum, item) => sum + item.value, 0);
    if (total <= 0) {
      return;
    }
    let remaining = { ...rect };
    const pending = weighted.map((item) => ({
      ...item,
      area: (item.value / total) * rect.width * rect.height,
    }));
    while (pending.length > 0 && remaining.width > 0 && remaining.height > 0) {
      const shortestSide = Math.min(remaining.width, remaining.height);
      const worstAspect = (row: typeof pending) => {
        const area = row.reduce((sum, item) => sum + item.area, 0);
        const largest = Math.max(...row.map((item) => item.area));
        const smallest = Math.min(...row.map((item) => item.area));
        const sideSquared = shortestSide ** 2 * aspectRatio;
        return Math.max(
          (sideSquared * largest) / area ** 2,
          area ** 2 / (sideSquared * smallest)
        );
      };
      const firstItem = pending.shift();
      if (!firstItem) {
        break;
      }
      const row = [firstItem];
      while (pending.length > 0) {
        const nextItem = pending[0];
        if (!nextItem || worstAspect([...row, nextItem]) > worstAspect(row)) {
          break;
        }
        row.push(pending.shift() ?? nextItem);
      }
      const rowArea = row.reduce((sum, item) => sum + item.area, 0);
      const horizontal = remaining.width >= remaining.height;
      const thickness = horizontal
        ? rowArea / remaining.height
        : rowArea / remaining.width;
      let cursor = horizontal ? remaining.x : remaining.y;
      for (const item of row) {
        const span = thickness > 0 ? item.area / thickness : 0;
        const box = horizontal
          ? {
              height: thickness,
              width: span,
              x: cursor,
              y: remaining.y,
            }
          : {
              height: span,
              width: thickness,
              x: remaining.x,
              y: cursor,
            };
        cursor += span;
        const index = nextIndex++;
        rectangles.push({
          ...box,
          datum: item.datum,
          depth,
          index,
          value: item.value,
        });
        const children = Array.isArray(item.datum.children)
          ? (item.datum.children as ChartDatum[])
          : [];
        if (children.length) {
          layout(
            children,
            {
              height: Math.max(0, box.height - padding * 2),
              width: Math.max(0, box.width - padding * 2),
              x: box.x + padding,
              y: box.y + padding,
            },
            depth + 1
          );
        }
      }
      if (horizontal) {
        remaining = {
          ...remaining,
          height: Math.max(0, remaining.height - thickness),
          y: remaining.y + thickness,
        };
      } else {
        remaining = {
          ...remaining,
          width: Math.max(0, remaining.width - thickness),
          x: remaining.x + thickness,
        };
      }
    }
  };
  layout(data, chart.plot, 0);
  const customContent = rootProps.content as
    | ((props: Record<string, unknown>) => React.ReactNode)
    | React.ReactElement
    | undefined;
  const stroke =
    (rootProps.stroke as string | undefined) ?? "var(--background, white)";
  const baseFill =
    (rootProps.fill as string | undefined) ?? "var(--chart-1, #6366f1)";
  return (
    <g data-slot="chart-treemap">
      {rectangles.map((box, index) => {
        const color =
          (box.datum.fill as string | undefined) ??
          `var(--chart-${(box.index % 5) + 1}, ${baseFill})`;
        const name = getDataValue(box.datum, nameKey, box.index);
        const width = box.width * animationProgress;
        const height = box.height * animationProgress;
        const x = box.x + (box.width - width) / 2;
        const y = box.y + (box.height - height) / 2;
        const handleEnter = () =>
          onMarkEnter(box.index, x + width / 2, y + height / 2, box.datum);
        const customProps = {
          ...box,
          height,
          value: box.value * animationProgress,
          width,
          x,
          y,
          "aria-label": `${getValueLabel(name)}: ${box.value}`,
          fill: color,
          name,
          onClick: handleEnter,
          onFocus: handleEnter,
          onPointerEnter: handleEnter,
          payload: box.datum,
          role: "button",
          stroke,
          tabIndex: 0,
        };
        if (typeof customContent === "function") {
          return (
            <React.Fragment key={`treemap-${index}`}>
              {React.createElement(customContent, customProps)}
            </React.Fragment>
          );
        }
        if (React.isValidElement(customContent)) {
          return React.cloneElement(
            customContent as React.ReactElement<Record<string, unknown>>,
            { ...customProps, key: `treemap-${index}` }
          );
        }
        return (
          <g key={`treemap-${index}`}>
            <rect
              aria-label={`${getValueLabel(name)}: ${box.value}`}
              data-index={box.index}
              data-slot="chart-treemap-cell"
              fill={color}
              fillOpacity={Math.max(0.35, 0.9 - box.depth * 0.12)}
              height={height}
              onClick={handleEnter}
              onFocus={handleEnter}
              onPointerEnter={handleEnter}
              role="button"
              stroke={stroke}
              tabIndex={0}
              width={width}
              x={x}
              y={y}
            />
            {width > 40 && height > 22 && (
              <text
                fill="var(--background, white)"
                fontSize="11"
                pointerEvents="none"
                x={x + 6}
                y={y + 16}
              >
                {getValueLabel(name)}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}

function SankeyMarks({
  onMarkEnter,
}: {
  onMarkEnter: (
    index: number,
    x: number,
    y: number,
    datum?: ChartDatum
  ) => void;
}) {
  const chart = useChartContext("Sankey");
  const rootProps = chart.rootProps;
  const animationProgress = getAnimationProgress(chart, rootProps);
  const rootData = rootProps.data;
  const data = (
    rootData && !Array.isArray(rootData) ? rootData : chart.chartData[0]
  ) as SankeyData | undefined;
  if (!(data && Array.isArray(data.nodes) && Array.isArray(data.links))) {
    return null;
  }
  const nodes = data.nodes;
  const links = data.links;
  const nodeWidth = Math.max(8, Number(rootProps.nodeWidth ?? 12));
  const nodePadding = Math.max(0, Number(rootProps.nodePadding ?? 10));
  const resolveNodeIndex = (node: number | string | SankeyNode) => {
    if (typeof node === "number") {
      return Number.isInteger(node) && node >= 0 && node < nodes.length
        ? node
        : -1;
    }
    if (typeof node === "string") {
      return nodes.findIndex((entry) => entry.name === node);
    }
    return nodes.indexOf(node);
  };
  const sourceIndices = links.map((link) => resolveNodeIndex(link.source));
  const targetIndices = links.map((link) => resolveNodeIndex(link.target));
  const depths = Array.from({ length: nodes.length }, () => 0);
  for (const _node of nodes) {
    links.forEach((_, linkIndex) => {
      const source = sourceIndices[linkIndex];
      const target = targetIndices[linkIndex];
      if (
        source !== undefined &&
        target !== undefined &&
        source >= 0 &&
        target >= 0 &&
        target !== source
      ) {
        depths[target] = Math.max(
          depths[target] ?? 0,
          Math.min(nodes.length - 1, (depths[source] ?? 0) + 1)
        );
      }
    });
  }
  const maxDepth = Math.max(
    1,
    depths.reduce((max, depth) => Math.max(max, depth), 0)
  );
  const align = rootProps.align ?? "justify";
  nodes.forEach((_, index) => {
    const hasIncoming = targetIndices.includes(index);
    const hasOutgoing = sourceIndices.includes(index);
    if (align === "left" && !hasIncoming) {
      depths[index] = 0;
    } else if ((align === "justify" || align === "right") && !hasOutgoing) {
      depths[index] = maxDepth;
    }
  });
  const alignedMaxDepth = Math.max(
    1,
    depths.reduce((max, depth) => Math.max(max, depth), 0)
  );
  const columns = Array.from({ length: alignedMaxDepth + 1 }, (_, depth) =>
    nodes
      .map((node, index) => ({ index, node }))
      .filter(({ index }) => depths[index] === depth)
  );
  const nodeValues = nodes.map((node, index) => {
    const incoming = links.reduce((sum, link, linkIndex) => {
      const amount = Math.max(0, asNumber(link.value) ?? 0);
      return sum + (targetIndices[linkIndex] === index ? amount : 0);
    }, 0);
    const outgoing = links.reduce((sum, link, linkIndex) => {
      const amount = Math.max(0, asNumber(link.value) ?? 0);
      return sum + (sourceIndices[linkIndex] === index ? amount : 0);
    }, 0);
    return Math.max(incoming, outgoing, asNumber(node.value) ?? 0);
  });
  const usableHeight = Math.max(
    0,
    chart.plot.height -
      Math.max(0, ...columns.map((column) => column.length - 1)) * nodePadding
  );
  const maxColumnValue = Math.max(
    1,
    columns.reduce(
      (max, column) =>
        Math.max(
          max,
          column.reduce((sum, item) => sum + (nodeValues[item.index] ?? 0), 0)
        ),
      0
    )
  );
  const scale = usableHeight / maxColumnValue;
  const nodePositions = nodes.map((node, index) => ({
    height: Math.max(1, (nodeValues[index] ?? 0) * scale),
    index,
    value: nodeValues[index] ?? 0,
    width: nodeWidth,
    x:
      chart.plot.x +
      (depths[index] / alignedMaxDepth) *
        Math.max(0, chart.plot.width - nodeWidth),
    y: chart.plot.y,
  }));
  columns.forEach((column) => {
    const columnHeight =
      column.reduce(
        (sum, item) => sum + (nodePositions[item.index]?.height ?? 0),
        0
      ) +
      Math.max(0, column.length - 1) * nodePadding;
    let y = chart.plot.y + Math.max(0, (chart.plot.height - columnHeight) / 2);
    column.forEach(({ index }) => {
      const position = nodePositions[index];
      if (position) {
        position.y = y;
        y += position.height + nodePadding;
      }
    });
  });
  const sourceOffsets = Array.from({ length: nodes.length }, () => 0);
  const targetOffsets = Array.from({ length: nodes.length }, () => 0);
  const color =
    (rootProps.nodeColor as string | undefined) ?? "var(--chart-1, #6366f1)";
  const nodeRenderer = rootProps.node;
  const linkRenderer = rootProps.link;
  const linkCurvature = Math.max(
    0,
    Math.min(1, Number(rootProps.linkCurvature ?? 0.5))
  );
  return (
    <g data-slot="chart-sankey">
      {links.map((link, index) => {
        const sourceIndex = sourceIndices[index];
        const targetIndex = targetIndices[index];
        if (
          sourceIndex === undefined ||
          targetIndex === undefined ||
          sourceIndex < 0 ||
          targetIndex < 0
        ) {
          return null;
        }
        const source = nodePositions[sourceIndex];
        const target = nodePositions[targetIndex];
        const sourceNode = nodes[sourceIndex];
        const targetNode = nodes[targetIndex];
        if (!(source && target && sourceNode && targetNode)) {
          return null;
        }
        const value = Math.max(0, asNumber(link.value) ?? 0);
        const thickness = Math.max(1, value * scale) * animationProgress;
        const y1 = source.y + (sourceOffsets[sourceIndex] ?? 0) + thickness / 2;
        const y2 = target.y + (targetOffsets[targetIndex] ?? 0) + thickness / 2;
        sourceOffsets[sourceIndex] =
          (sourceOffsets[sourceIndex] ?? 0) + thickness;
        targetOffsets[targetIndex] =
          (targetOffsets[targetIndex] ?? 0) + thickness;
        const middle = (source.x + source.width + target.x) / 2;
        const path = `M ${source.x + source.width} ${y1} C ${
          source.x +
          source.width +
          (target.x - source.x - source.width) * linkCurvature
        } ${y1}, ${
          target.x - (target.x - source.x - source.width) * linkCurvature
        } ${y2}, ${target.x} ${y2}`;
        const linkProps = {
          index,
          payload: link,
          source: sourceNode,
          sourceX: source.x + source.width,
          sourceY: y1,
          target: targetNode,
          targetX: target.x,
          targetY: y2,
          value: value * animationProgress,
        };
        const customLink =
          typeof linkRenderer === "function"
            ? React.createElement(
                linkRenderer as React.ComponentType<Record<string, unknown>>,
                linkProps
              )
            : React.isValidElement(linkRenderer)
              ? React.cloneElement(
                  linkRenderer as React.ReactElement<Record<string, unknown>>,
                  linkProps
                )
              : null;
        if (customLink) {
          const enter = () =>
            onMarkEnter(index, middle, (y1 + y2) / 2, {
              ...link,
              name: `${sourceNode.name} → ${targetNode.name}`,
            });
          return (
            <g
              aria-label={`${sourceNode.name ?? "Source"} to ${targetNode.name ?? "Target"}: ${value}`}
              key={`sankey-link-${index}`}
              onClick={enter}
              onFocus={enter}
              onPointerEnter={enter}
              role="button"
              tabIndex={0}
            >
              {customLink}
            </g>
          );
        }
        return (
          <path
            aria-label={`${sourceNode.name ?? "Source"} to ${targetNode.name ?? "Target"}: ${value}`}
            d={path}
            data-index={index}
            data-slot="chart-sankey-link"
            fill="none"
            key={`sankey-link-${index}`}
            onClick={() =>
              onMarkEnter(index, middle, (y1 + y2) / 2, {
                ...link,
                name: `${sourceNode.name} → ${targetNode.name}`,
              })
            }
            onFocus={() =>
              onMarkEnter(index, middle, (y1 + y2) / 2, {
                ...link,
                name: `${sourceNode.name} → ${targetNode.name}`,
              })
            }
            onPointerEnter={() =>
              onMarkEnter(index, middle, (y1 + y2) / 2, {
                ...link,
                name: `${sourceNode.name} → ${targetNode.name}`,
              })
            }
            role="button"
            stroke={
              (link.color as string | undefined) ?? "var(--chart-2, #22c55e)"
            }
            strokeOpacity={0.45}
            strokeWidth={thickness}
            tabIndex={0}
          />
        );
      })}
      {nodePositions.map((position, index) => {
        const node = nodes[index];
        if (!node) {
          return null;
        }
        const width = position.width * animationProgress;
        const height = position.height * animationProgress;
        const x = position.x + (position.width - width) / 2;
        const y = position.y + (position.height - height) / 2;
        const nodeProps: SankeyNodeProps = {
          height,
          index,
          payload: node,
          value: position.value * animationProgress,
          width,
          x,
          y,
        };
        const customNode =
          typeof nodeRenderer === "function"
            ? React.createElement(
                nodeRenderer as React.ComponentType<Record<string, unknown>>,
                nodeProps
              )
            : React.isValidElement(nodeRenderer)
              ? React.cloneElement(
                  nodeRenderer as React.ReactElement<Record<string, unknown>>,
                  nodeProps
                )
              : null;
        if (customNode) {
          const enter = () =>
            onMarkEnter(index, x + width / 2, y + height / 2, {
              ...node,
              value: position.value * animationProgress,
            });
          return (
            <g
              aria-label={`${node.name ?? `Node ${index}`}: ${position.value}`}
              key={`sankey-node-${index}`}
              onClick={enter}
              onFocus={enter}
              onPointerEnter={enter}
              role="button"
              tabIndex={0}
            >
              {customNode}
            </g>
          );
        }
        return (
          <g key={`sankey-node-${index}`}>
            <rect
              aria-label={`${node.name ?? `Node ${index}`}: ${position.value}`}
              data-index={index}
              data-slot="chart-sankey-node"
              fill={(node.fill as string | undefined) ?? color}
              height={height}
              onClick={() =>
                onMarkEnter(index, x + width / 2, y + height / 2, {
                  ...node,
                  value: position.value * animationProgress,
                })
              }
              onFocus={() =>
                onMarkEnter(index, x + width / 2, y + height / 2, {
                  ...node,
                  value: position.value * animationProgress,
                })
              }
              onPointerEnter={() =>
                onMarkEnter(
                  index,
                  position.x + position.width / 2,
                  position.y + position.height / 2,
                  { ...node, value: position.value }
                )
              }
              role="button"
              tabIndex={0}
              width={width}
              x={x}
              y={y}
            />
            <text
              fill="var(--foreground, #18181b)"
              fontSize="10"
              textAnchor={depths[index] === alignedMaxDepth ? "end" : "start"}
              x={depths[index] === alignedMaxDepth ? x - 4 : x + width + 4}
              y={y + height / 2 + 3}
            >
              {node.name}
            </text>
          </g>
        );
      })}
    </g>
  );
}

function SunburstMarks({
  onMarkEnter,
}: {
  onMarkEnter: (
    index: number,
    x: number,
    y: number,
    datum?: ChartDatum
  ) => void;
}) {
  const chart = useChartContext("SunburstChart");
  const rootProps = chart.rootProps;
  const animationProgress = getAnimationProgress(chart, rootProps);
  const root = chart.chartData[0] as SunburstData | undefined;
  if (!root) {
    return null;
  }
  const cx = chart.plot.x + chart.plot.width / 2;
  const cy = chart.plot.y + chart.plot.height / 2;
  const maxRadius = Math.min(chart.plot.width, chart.plot.height) / 2;
  const innerRadius = getPercent(
    rootProps.innerRadius as number | string | undefined,
    maxRadius
  );
  const startAngle = Number(rootProps.startAngle ?? -90);
  const endAngle = Number(rootProps.endAngle ?? 270);
  const rectangles: Array<{
    datum: SunburstData;
    depth: number;
    end: number;
    index: number;
    start: number;
    value: number;
  }> = [];
  let nextIndex = 0;
  const walk = (
    node: SunburstData,
    start: number,
    end: number,
    depth: number
  ) => {
    const children = Array.isArray(node.children) ? node.children : [];
    if (!children.length) {
      return;
    }
    const total = children.reduce(
      (sum, child) => sum + getNodeValue(child, "value"),
      0
    );
    if (total <= 0) {
      return;
    }
    let cursor = start;
    children.forEach((child) => {
      const value = getNodeValue(child, "value");
      const sliceEnd = cursor + ((end - start) * value) / total;
      const index = nextIndex++;
      rectangles.push({
        datum: child,
        depth,
        end: sliceEnd,
        index,
        start: cursor,
        value,
      });
      walk(child, cursor, sliceEnd, depth + 1);
      cursor = sliceEnd;
    });
  };
  walk(root, startAngle, endAngle, 0);
  const maxDepth = Math.max(1, ...rectangles.map((item) => item.depth + 1));
  const ringWidth = (maxRadius - innerRadius) / maxDepth;
  return (
    <g data-slot="chart-sunburst">
      {rectangles.map((item) => {
        const inner = innerRadius + item.depth * ringWidth * animationProgress;
        const outer = inner + ringWidth * animationProgress;
        const end = item.start + (item.end - item.start) * animationProgress;
        const point = getPoint(
          cx,
          cy,
          (inner + outer) / 2,
          (item.start + end) / 2
        );
        return (
          <g key={`sunburst-${item.index}`}>
            <path
              aria-label={`${item.datum.name ?? "Segment"}: ${item.value}`}
              d={getArcPath(cx, cy, inner, outer, item.start, end)}
              data-index={item.index}
              data-slot="chart-sunburst-segment"
              fill={
                (item.datum.fill as string | undefined) ??
                `var(--chart-${(item.depth % 5) + 1}, #6366f1)`
              }
              onClick={() =>
                onMarkEnter(item.index, point.x, point.y, item.datum)
              }
              onFocus={() =>
                onMarkEnter(item.index, point.x, point.y, item.datum)
              }
              onPointerEnter={() =>
                onMarkEnter(item.index, point.x, point.y, item.datum)
              }
              role="button"
              stroke="var(--background, white)"
              tabIndex={0}
            />
            {outer - inner > 18 && Math.abs(end - item.start) > 12 && (
              <text
                fill="var(--background, white)"
                fontSize="9"
                pointerEvents="none"
                textAnchor="middle"
                x={point.x}
                y={point.y}
              >
                {item.datum.name}
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}
