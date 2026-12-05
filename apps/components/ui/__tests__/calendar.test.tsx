import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { Calendar } from "../calendar";

const january = new Date(2024, 0, 1);
const getDateButton = (date: Date) =>
  screen.getByRole("button", {
    name: new Intl.DateTimeFormat(undefined, { dateStyle: "full" }).format(
      date
    ),
  });

describe("Calendar", () => {
  it("selects dates in uncontrolled single mode", () => {
    render(<Calendar mode="single" month={january} />);

    const dateButton = getDateButton(new Date(2024, 0, 15));
    fireEvent.click(dateButton);

    expect(dateButton).toHaveAttribute("aria-pressed", "true");
  });

  it("selects a date range and ignores disabled dates", () => {
    const onSelect = vi.fn();
    render(
      <Calendar
        disabled={(date) => date.getDate() === 15}
        mode="range"
        month={january}
        onSelect={onSelect}
      />
    );

    fireEvent.click(getDateButton(new Date(2024, 0, 12)));
    fireEvent.click(getDateButton(new Date(2024, 0, 15)));
    expect(onSelect).toHaveBeenLastCalledWith({
      from: new Date(2024, 0, 12),
    });

    fireEvent.click(getDateButton(new Date(2024, 0, 18)));
    expect(onSelect).toHaveBeenLastCalledWith({
      from: new Date(2024, 0, 12),
      to: new Date(2024, 0, 18),
    });
  });

  it("keeps the selected range connected across date-cell gaps", () => {
    render(<Calendar mode="range" month={january} />);

    fireEvent.click(getDateButton(new Date(2024, 0, 12)));
    fireEvent.click(getDateButton(new Date(2024, 0, 18)));

    const startButton = getDateButton(new Date(2024, 0, 12));
    const middleButton = getDateButton(new Date(2024, 0, 15));
    const endButton = getDateButton(new Date(2024, 0, 18));

    expect(startButton).toHaveClass("bg-primary");
    expect(startButton).toHaveClass("rounded-lg");
    expect(startButton.closest('[role="gridcell"]')).toHaveClass(
      "bg-accent",
      "rounded-l-lg",
      "after:bg-accent"
    );
    expect(middleButton).toHaveClass("bg-accent");
    expect(middleButton.closest('[role="gridcell"]')).toHaveClass(
      "bg-accent",
      "before:bg-accent",
      "after:bg-accent"
    );
    expect(endButton).toHaveClass("bg-primary");
    expect(endButton).toHaveClass("rounded-lg");
    expect(endButton.closest('[role="gridcell"]')).toHaveClass(
      "bg-accent",
      "rounded-r-lg",
      "before:bg-accent"
    );
  });

  it("changes months from the dropdown and renders week numbers", () => {
    const onMonthChange = vi.fn();
    render(
      <Calendar
        captionLayout="dropdown"
        mode="single"
        month={january}
        onMonthChange={onMonthChange}
        showWeekNumber
      />
    );

    fireEvent.change(screen.getByRole("combobox", { name: "Select month" }), {
      target: { value: "1" },
    });

    expect(onMonthChange).toHaveBeenCalledWith(new Date(2024, 1, 1));
    expect(screen.getAllByRole("rowheader").length).toBeGreaterThan(0);
  });
});
