"use client";

import type { ChartConfig } from "@/components/ui/chart";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  XAxis,
  YAxis,
} from "@/components/ui/chart";

const chartData = [
  { desktop: 186, mobile: 80, month: "January" },
  { desktop: 305, mobile: 200, month: "February" },
  { desktop: 237, mobile: 120, month: "March" },
  { desktop: 273, mobile: 190, month: "April" },
  { desktop: 209, mobile: 130, month: "May" },
  { desktop: 314, mobile: 240, month: "June" },
];

const chartConfig = {
  desktop: { label: "Desktop", color: "var(--chart-1)" },
  mobile: { label: "Mobile", color: "var(--chart-2)" },
} satisfies ChartConfig;

export function ChartAreaExpand() {
  return (
    <ChartContainer className="h-[240px] w-full" config={chartConfig}>
      <AreaChart
        data={chartData}
        margin={{ left: 8, right: 12 }}
        stackOffset="expand"
      >
        <CartesianGrid vertical={false} />
        <XAxis axisLine={false} dataKey="month" tickLine={false} />
        <YAxis
          axisLine={false}
          domain={[0, 1]}
          tickFormatter={(value) => `${Math.round(Number(value) * 100)}%`}
          tickLine={false}
          width={36}
        />
        <ChartTooltip content={<ChartTooltipContent />} />
        <Area
          dataKey="mobile"
          fill="var(--color-mobile)"
          fillOpacity={0.3}
          stackId="visitors"
          stroke="var(--color-mobile)"
        />
        <Area
          dataKey="desktop"
          fill="var(--color-desktop)"
          fillOpacity={0.3}
          stackId="visitors"
          stroke="var(--color-desktop)"
        />
      </AreaChart>
    </ChartContainer>
  );
}
