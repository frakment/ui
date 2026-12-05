"use client";

import { Calendar } from "@/components/ui/calendar";

export function CalendarCaption() {
  return (
    <Calendar
      captionLayout="dropdown"
      className="rounded-lg border"
      mode="single"
    />
  );
}
