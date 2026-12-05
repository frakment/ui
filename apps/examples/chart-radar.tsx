"use client";

import type { ChartConfig } from "@/components/ui/chart";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
} from "@/components/ui/chart";

const chartData = [
  { desktop: 86, mobile: 70, subject: "Design" },
  { desktop: 78, mobile: 88, subject: "Usability" },
  { desktop: 92, mobile: 74, subject: "Performance" },
  { desktop: 68, mobile: 82, subject: "Features" },
  { desktop: 84, mobile: 90, subject: "Support" },
];

const chartConfig = {
  desktop: { label: "Desktop", color: "var(--chart-1)" },
  mobile: { label: "Mobile", color: "var(--chart-2)" },
} satisfies ChartConfig;

export function ChartRadar() {
  return (
    <ChartContainer className="h-[260px] w-full" config={chartConfig}>
      <RadarChart data={chartData}>
        <PolarGrid />
        <PolarAngleAxis dataKey="subject" />
        <PolarRadiusAxis />
        <ChartTooltip content={<ChartTooltipContent />} />
        <Radar
          dataKey="desktop"
          fill="var(--color-desktop)"
          fillOpacity={0.16}
          stroke="var(--color-desktop)"
        />
        <Radar
          dataKey="mobile"
          fill="var(--color-mobile)"
          fillOpacity={0.16}
          stroke="var(--color-mobile)"
        />
      </RadarChart>
    </ChartContainer>
  );
}
