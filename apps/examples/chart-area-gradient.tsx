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
  { visitors: 186, month: "January" },
  { visitors: 305, month: "February" },
  { visitors: 237, month: "March" },
  { visitors: 273, month: "April" },
  { visitors: 209, month: "May" },
  { visitors: 314, month: "June" },
];

const chartConfig = {
  visitors: { label: "Visitors", color: "var(--chart-1)" },
} satisfies ChartConfig;

export function ChartAreaGradient() {
  return (
    <ChartContainer className="h-[240px] w-full" config={chartConfig}>
      <AreaChart data={chartData} margin={{ left: 8, right: 12 }}>
        <defs>
          <linearGradient
            id="chart-area-gradient"
            x1="0%"
            x2="0%"
            y1="0%"
            y2="100%"
          >
            <stop
              offset="0%"
              stopColor="var(--color-visitors)"
              stopOpacity={0.7}
            />
            <stop
              offset="100%"
              stopColor="var(--color-visitors)"
              stopOpacity={0.05}
            />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} />
        <XAxis axisLine={false} dataKey="month" tickLine={false} />
        <YAxis axisLine={false} tickLine={false} width={32} />
        <ChartTooltip content={<ChartTooltipContent />} />
        <Area
          dataKey="visitors"
          fill="url(#chart-area-gradient)"
          fillOpacity={1}
          stroke="var(--color-visitors)"
        />
      </AreaChart>
    </ChartContainer>
  );
}
