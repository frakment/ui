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
  { actual: 186, forecast: 160, month: "January" },
  { actual: 305, forecast: 220, month: "February" },
  { actual: 237, forecast: 210, month: "March" },
  { actual: 273, forecast: 290, month: "April" },
  { actual: 209, forecast: 320, month: "May" },
  { actual: 314, forecast: 350, month: "June" },
];

const chartConfig = {
  actual: { label: "Actual", color: "var(--chart-1)" },
  forecast: { label: "Forecast", color: "var(--chart-2)" },
} satisfies ChartConfig;

export function ChartArea() {
  return (
    <ChartContainer className="h-[240px] w-full" config={chartConfig}>
      <AreaChart data={chartData} margin={{ left: 8, right: 12 }}>
        <CartesianGrid vertical={false} />
        <XAxis
          axisLine={false}
          dataKey="month"
          tickLine={false}
          tickMargin={8}
        />
        <YAxis axisLine={false} tickLine={false} width={32} />
        <ChartTooltip content={<ChartTooltipContent />} />
        <Area
          dataKey="actual"
          fill="var(--color-actual)"
          fillOpacity={0.2}
          stroke="var(--color-actual)"
          type="monotone"
        />
        <Area
          dataKey="forecast"
          fill="var(--color-forecast)"
          fillOpacity={0.2}
          stroke="var(--color-forecast)"
          type="monotone"
        />
      </AreaChart>
    </ChartContainer>
  );
}
