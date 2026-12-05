"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Card, CardContent, CardFooter } from "@/components/ui/card";

const addDays = (date: Date, amount: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + amount);

export function CalendarWithPresets() {
  const [date, setDate] = React.useState<Date | undefined>(
    () => new Date(new Date().getFullYear(), 1, 12)
  );
  const [currentMonth, setCurrentMonth] = React.useState<Date>(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  );

  return (
    <Card className="mx-auto w-fit max-w-[300px]" size="sm">
      <CardContent>
        <Calendar
          className="p-0 [--cell-size:--spacing(9.5)]"
          fixedWeeks
          mode="single"
          month={currentMonth}
          onMonthChange={setCurrentMonth}
          onSelect={setDate}
          selected={date}
        />
      </CardContent>
      <CardFooter className="flex flex-wrap gap-2 border-t">
        {[
          { label: "Today", value: 0 },
          { label: "Tomorrow", value: 1 },
          { label: "In 3 days", value: 3 },
          { label: "In a week", value: 7 },
          { label: "In 2 weeks", value: 14 },
        ].map((preset) => (
          <Button
            className="flex-1"
            key={preset.value}
            onClick={() => {
              const nextDate = addDays(new Date(), preset.value);
              setDate(nextDate);
              setCurrentMonth(
                new Date(nextDate.getFullYear(), nextDate.getMonth(), 1)
              );
            }}
            size="sm"
            variant="outline"
          >
            {preset.label}
          </Button>
        ))}
      </CardFooter>
    </Card>
  );
}
