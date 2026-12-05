"use client";

import { Monitor, Smartphone } from "lucide-react";

import type { ChartConfig } from "@/components/ui/chart";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ChartContainer,
  ChartLegend,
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
  desktop: { icon: Monitor, label: "Desktop", color: "var(--chart-1)" },
  mobile: { icon: Smartphone, label: "Mobile", color: "var(--chart-2)" },
} satisfies ChartConfig;

export function ChartAreaIcons() {
  return (
    <ChartContainer className="h-[280px] w-full" config={chartConfig}>
      <AreaChart data={chartData}>
        <CartesianGrid vertical={false} />
        <XAxis axisLine={false} dataKey="month" tickLine={false} />
        <YAxis axisLine={false} tickLine={false} width={32} />
        <ChartTooltip content={<ChartTooltipContent />} />
        <Area
          dataKey="desktop"
          fill="var(--color-desktop)"
          fillOpacity={0.2}
          stroke="var(--color-desktop)"
        />
        <Area
          dataKey="mobile"
          fill="var(--color-mobile)"
          fillOpacity={0.2}
          stroke="var(--color-mobile)"
        />
        <ChartLegend />
      </AreaChart>
    </ChartContainer>
  );
}
