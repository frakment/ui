"use client";

import * as React from "react";
import type { DateRange } from "@/components/ui/calendar";
import { Calendar } from "@/components/ui/calendar";
import { Card, CardContent } from "@/components/ui/card";

const addDays = (date: Date, amount: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + amount);

export function CalendarRange() {
  const [dateRange, setDateRange] = React.useState<DateRange | undefined>(
    () => {
      const from = new Date(new Date().getFullYear(), 0, 12);
      return { from, to: addDays(from, 30) };
    }
  );

  return (
    <Card className="mx-auto w-fit p-0">
      <CardContent className="p-0">
        <Calendar
          defaultMonth={dateRange?.from}
          disabled={(date) =>
            date > new Date() || date < new Date("1900-01-01")
          }
          mode="range"
          numberOfMonths={2}
          onSelect={setDateRange}
          selected={dateRange}
        />
      </CardContent>
    </Card>
  );
}
