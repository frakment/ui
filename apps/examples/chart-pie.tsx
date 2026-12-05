"use client";

import type { ChartConfig } from "@/components/ui/chart";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  Pie,
  PieChart,
} from "@/components/ui/chart";

const chartData = [
  { browser: "Chrome", fill: "var(--chart-1)", visitors: 275 },
  { browser: "Safari", fill: "var(--chart-2)", visitors: 200 },
  { browser: "Firefox", fill: "var(--chart-3)", visitors: 187 },
  { browser: "Edge", fill: "var(--chart-4)", visitors: 173 },
  { browser: "Other", fill: "var(--chart-5)", visitors: 90 },
];

const chartConfig = {
  visitors: { label: "Visitors", color: "var(--chart-1)" },
} satisfies ChartConfig;

export function ChartPie() {
  return (
    <ChartContainer className="h-[240px] w-full" config={chartConfig}>
      <PieChart data={chartData}>
        <ChartTooltip content={<ChartTooltipContent />} />
        <Pie
          dataKey="visitors"
          innerRadius={48}
          name="browser"
          outerRadius={84}
          paddingAngle={2}
        />
      </PieChart>
    </ChartContainer>
  );
}
