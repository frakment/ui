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
  { month: "January", revenue: 186 },
  { month: "February", revenue: 305 },
  { month: "March", revenue: 237 },
  { month: "April", revenue: 273 },
  { month: "May", revenue: 209 },
  { month: "June", revenue: 314 },
];

const chartConfig = {
  revenue: { label: "Revenue", color: "var(--chart-1)" },
} satisfies ChartConfig;

export function ChartAreaAxes() {
  return (
    <ChartContainer className="h-[240px] w-full" config={chartConfig}>
      <AreaChart data={chartData} margin={{ left: 12, right: 12 }}>
        <CartesianGrid horizontal={false} />
        <XAxis
          axisLine={false}
          dataKey="month"
          tickFormatter={(value) => String(value).slice(0, 3)}
          tickLine={false}
          tickMargin={8}
        />
        <YAxis
          axisLine={false}
          domain={[0, 400]}
          tickCount={5}
          tickLine={false}
          width={40}
        />
        <ChartTooltip content={<ChartTooltipContent />} />
        <Area
          dataKey="revenue"
          fill="var(--color-revenue)"
          fillOpacity={0.18}
          stroke="var(--color-revenue)"
          type="monotone"
        />
      </AreaChart>
    </ChartContainer>
  );
}
