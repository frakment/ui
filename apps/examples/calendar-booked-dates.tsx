"use client";

import * as React from "react";

import { Calendar } from "@/components/ui/calendar";
import { Card, CardContent } from "@/components/ui/card";

export function CalendarBookedDates() {
  const [date, setDate] = React.useState<Date | undefined>(
    () => new Date(new Date().getFullYear(), 1, 3)
  );
  const bookedDates = Array.from(
    { length: 15 },
    (_, index) => new Date(new Date().getFullYear(), 1, 12 + index)
  );

  return (
    <Card className="mx-auto w-fit p-0">
      <CardContent className="p-0">
        <Calendar
          className="rounded-lg"
          defaultMonth={date}
          disabled={bookedDates}
          mode="single"
          modifiers={{ booked: bookedDates }}
          modifiersClassNames={{
            booked: "[&>button]:line-through opacity-100",
          }}
          onSelect={setDate}
          selected={date}
        />
      </CardContent>
    </Card>
  );
}
