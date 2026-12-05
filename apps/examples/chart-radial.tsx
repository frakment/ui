"use client";

import type { ChartConfig } from "@/components/ui/chart";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  RadialBar,
  RadialBarChart,
} from "@/components/ui/chart";

const chartData = [
  { fill: "var(--chart-1)", name: "Desktop", value: 82 },
  { fill: "var(--chart-2)", name: "Mobile", value: 64 },
  { fill: "var(--chart-3)", name: "Tablet", value: 46 },
];

const chartConfig = {
  value: { label: "Visitors", color: "var(--chart-1)" },
} satisfies ChartConfig;

export function ChartRadial() {
  return (
    <ChartContainer className="h-[260px] w-full" config={chartConfig}>
      <RadialBarChart data={chartData}>
        <ChartTooltip content={<ChartTooltipContent />} />
        <RadialBar background barSize={16} dataKey="value" innerRadius="20%" />
      </RadialBarChart>
    </ChartContainer>
  );
}
