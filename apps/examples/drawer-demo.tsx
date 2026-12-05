"use client";

import { Minus, Plus } from "lucide-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import type { ChartConfig } from "@/components/ui/chart";
import { Bar, BarChart, ChartContainer } from "@/components/ui/chart";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";

const data = [
  { goal: 400 },
  { goal: 300 },
  { goal: 200 },
  { goal: 300 },
  { goal: 200 },
  { goal: 278 },
  { goal: 189 },
  { goal: 239 },
  { goal: 300 },
  { goal: 200 },
  { goal: 278 },
  { goal: 189 },
  { goal: 349 },
];

const chartConfig = {
  goal: { label: "Goal", color: "var(--chart-1)" },
} satisfies ChartConfig;

export function DrawerDemo() {
  const [goal, setGoal] = React.useState(350);

  function adjustGoal(adjustment: number) {
    setGoal((currentGoal) =>
      Math.max(200, Math.min(400, currentGoal + adjustment))
    );
  }

  return (
    <Drawer>
      <DrawerTrigger asChild>
        <Button variant="outline">Set your goal</Button>
      </DrawerTrigger>
      <DrawerContent>
        <div className="mx-auto w-full max-w-sm">
          <DrawerHeader>
            <DrawerTitle>Move Goal</DrawerTitle>
            <DrawerDescription>Set your daily activity goal.</DrawerDescription>
          </DrawerHeader>
          <div className="p-4 pb-0">
            <div className="flex items-center justify-center gap-2">
              <Button
                className="size-8 shrink-0 rounded-full"
                disabled={goal <= 200}
                onClick={() => adjustGoal(-10)}
                size="icon"
                variant="outline"
              >
                <Minus />
                <span className="sr-only">Decrease goal</span>
              </Button>
              <div className="flex-1 text-center">
                <div className="text-7xl font-bold tracking-tighter">
                  {goal}
                </div>
                <div className="text-muted-foreground text-[0.7rem] uppercase">
                  Calories/day
                </div>
              </div>
              <Button
                className="size-8 shrink-0 rounded-full"
                disabled={goal >= 400}
                onClick={() => adjustGoal(10)}
                size="icon"
                variant="outline"
              >
                <Plus />
                <span className="sr-only">Increase goal</span>
              </Button>
            </div>
            <ChartContainer
              className="mt-3 h-[120px] w-full"
              config={chartConfig}
            >
              <BarChart data={data}>
                <Bar dataKey="goal" fill="var(--color-goal)" />
              </BarChart>
            </ChartContainer>
          </div>
          <DrawerFooter>
            <Button>Submit</Button>
            <DrawerClose asChild>
              <Button variant="outline">Cancel</Button>
            </DrawerClose>
          </DrawerFooter>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
