"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

export interface DateRange {
  from?: Date;
  to?: Date;
}

export interface CalendarDay {
  date: Date;
  displayMonth: Date;
}

export interface CalendarModifiers {
  disabled?: boolean;
  outside?: boolean;
  range_end?: boolean;
  range_middle?: boolean;
  range_start?: boolean;
  selected?: boolean;
  today?: boolean;
  [name: string]: boolean | undefined;
}

export interface CalendarDayButtonProps extends React.ComponentProps<"button"> {
  day: CalendarDay;
  modifiers: CalendarModifiers;
}

type CalendarMatcher = Date | readonly Date[] | ((date: Date) => boolean);

interface CalendarBaseProps
  extends Omit<React.ComponentProps<"div">, "onSelect"> {
  captionLayout?: "label" | "dropdown";
  components?: {
    DayButton?: React.ComponentType<CalendarDayButtonProps>;
  };
  defaultMonth?: Date;
  disabled?: CalendarMatcher;
  fixedWeeks?: boolean;
  formatters?: {
    formatMonthDropdown?: (date: Date) => string;
  };
  modifiers?: Record<string, CalendarMatcher>;
  modifiersClassNames?: Record<string, string>;
  month?: Date;
  numberOfMonths?: number;
  onMonthChange?: (month: Date) => void;
  showWeekNumber?: boolean;
  weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
}

interface SingleCalendarProps extends CalendarBaseProps {
  defaultSelected?: Date;
  mode?: "single";
  onSelect?: (date: Date | undefined) => void;
  selected?: Date;
}

interface RangeCalendarProps extends CalendarBaseProps {
  defaultSelected?: DateRange;
  mode: "range";
  onSelect?: (range: DateRange | undefined) => void;
  selected?: DateRange;
}

export type CalendarProps = SingleCalendarProps | RangeCalendarProps;

const startOfMonth = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), 1);

const dateKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const isSameDay = (first?: Date, second?: Date) =>
  first !== undefined &&
  second !== undefined &&
  first.getFullYear() === second.getFullYear() &&
  first.getMonth() === second.getMonth() &&
  first.getDate() === second.getDate();

const isBeforeDay = (first: Date, second: Date) =>
  new Date(first.getFullYear(), first.getMonth(), first.getDate()).getTime() <
  new Date(second.getFullYear(), second.getMonth(), second.getDate()).getTime();

const matchesDate = (date: Date, matcher?: CalendarMatcher) => {
  if (!matcher) {
    return false;
  }
  if (matcher instanceof Date) {
    return isSameDay(date, matcher);
  }
  if (typeof matcher === "function") {
    return matcher(date);
  }
  return matcher.some((match) => isSameDay(date, match));
};

const getMonthWeeks = (
  month: Date,
  fixedWeeks: boolean,
  weekStartsOn: number
) => {
  const firstDay = startOfMonth(month);
  const offset = (firstDay.getDay() - weekStartsOn + 7) % 7;
  const daysInMonth = new Date(
    month.getFullYear(),
    month.getMonth() + 1,
    0
  ).getDate();
  const dayCount = fixedWeeks ? 42 : Math.ceil((offset + daysInMonth) / 7) * 7;
  const firstDate = new Date(month.getFullYear(), month.getMonth(), 1 - offset);
  const dates = Array.from(
    { length: dayCount },
    (_, index) =>
      new Date(
        firstDate.getFullYear(),
        firstDate.getMonth(),
        firstDate.getDate() + index
      )
  );

  return Array.from({ length: dayCount / 7 }, (_, index) =>
    dates.slice(index * 7, index * 7 + 7)
  );
};

const getIsoWeekNumber = (date: Date) => {
  const day = new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  );
  day.setUTCDate(day.getUTCDate() + 4 - (day.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(day.getUTCFullYear(), 0, 1));
  return Math.ceil(
    ((day.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7
  );
};

const getSelectedDate = (selection?: Date | DateRange) =>
  selection instanceof Date ? selection : selection?.from;

function CalendarDayButton({
  className,
  day,
  modifiers,
  children,
  ...props
}: CalendarDayButtonProps) {
  const label = new Intl.DateTimeFormat(undefined, {
    dateStyle: "full",
  }).format(day.date);

  return (
    <button
      aria-label={props["aria-label"] ?? label}
      aria-pressed={modifiers.selected}
      className={cn(
        "hover:bg-accent hover:text-accent-foreground focus-visible:ring-ring/50 relative z-10 grid size-(--cell-size) min-w-0 place-items-center rounded-lg border border-transparent text-sm transition-colors focus-visible:z-10 focus-visible:ring-[3px] disabled:pointer-events-none disabled:opacity-40",
        modifiers.outside && "text-muted-foreground/60",
        modifiers.today &&
          !modifiers.selected &&
          "border-border text-foreground",
        modifiers.selected && "bg-primary text-primary-foreground",
        modifiers.range_middle &&
          "bg-accent text-accent-foreground rounded-none",
        className
      )}
      data-calendar-date={dateKey(day.date)}
      data-outside={modifiers.outside || undefined}
      data-selected={modifiers.selected || undefined}
      type="button"
      {...props}
    >
      {children ?? day.date.getDate()}
    </button>
  );
}

function Calendar(props: CalendarProps) {
  const {
    captionLayout = "label",
    className,
    components,
    defaultMonth,
    disabled,
    fixedWeeks = false,
    formatters,
    mode,
    modifiers: customMatchers,
    modifiersClassNames,
    month,
    numberOfMonths = 1,
    onMonthChange,
    onSelect,
    selected: selectedProp,
    defaultSelected,
    showWeekNumber = false,
    weekStartsOn = 0,
    ...containerProps
  } = props;
  const selectedIsControlled = Object.hasOwn(props, "selected");
  const [uncontrolledSelection, setUncontrolledSelection] = React.useState<
    Date | DateRange | undefined
  >(() => defaultSelected);
  const [uncontrolledMonth, setUncontrolledMonth] = React.useState(() =>
    startOfMonth(
      defaultMonth ??
        getSelectedDate(selectedProp ?? defaultSelected) ??
        new Date()
    )
  );
  const selected = selectedIsControlled ? selectedProp : uncontrolledSelection;
  const currentMonth = month ?? uncontrolledMonth;
  const monthCount = Number.isFinite(numberOfMonths)
    ? Math.max(1, Math.floor(numberOfMonths))
    : 1;
  const visibleMonths = Array.from(
    { length: monthCount },
    (_, index) =>
      new Date(currentMonth.getFullYear(), currentMonth.getMonth() + index, 1)
  );
  const dayButtonRefs = React.useRef(new Map<string, HTMLButtonElement>());
  const today = new Date();
  const selectedDate = getSelectedDate(selected);
  const firstMonthWeeks = getMonthWeeks(
    visibleMonths[0],
    fixedWeeks,
    weekStartsOn
  );
  const focusDate =
    selectedDate &&
    visibleMonths.some(
      (visibleMonth) =>
        selectedDate.getFullYear() === visibleMonth.getFullYear() &&
        selectedDate.getMonth() === visibleMonth.getMonth()
    ) &&
    !matchesDate(selectedDate, disabled)
      ? selectedDate
      : firstMonthWeeks
          .flat()
          .find(
            (date) =>
              date.getMonth() === visibleMonths[0].getMonth() &&
              date.getFullYear() === visibleMonths[0].getFullYear() &&
              !matchesDate(date, disabled)
          );

  const changeMonth = (nextMonth: Date) => {
    const normalizedMonth = startOfMonth(nextMonth);
    if (month === undefined) {
      setUncontrolledMonth(normalizedMonth);
    }
    onMonthChange?.(normalizedMonth);
  };

  const selectDate = (date: Date) => {
    if (matchesDate(date, disabled)) {
      return;
    }

    if (mode === "range") {
      const currentRange =
        selected && !(selected instanceof Date) ? selected : undefined;
      const nextRange =
        !currentRange?.from || currentRange.to
          ? { from: date }
          : isBeforeDay(date, currentRange.from)
            ? { from: date, to: currentRange.from }
            : { from: currentRange.from, to: date };

      if (!selectedIsControlled) {
        setUncontrolledSelection(nextRange);
      }
      onSelect?.(nextRange);
    } else {
      if (!selectedIsControlled) {
        setUncontrolledSelection(date);
      }
      onSelect?.(date);
    }

    if (
      date.getFullYear() !== currentMonth.getFullYear() ||
      date.getMonth() !== currentMonth.getMonth()
    ) {
      changeMonth(date);
    }
  };

  const handleDayKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    date: Date
  ) => {
    const delta: Record<string, number> = {
      ArrowDown: 7,
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
    };
    const step = delta[event.key];
    if (step === undefined) {
      return;
    }

    event.preventDefault();
    let targetDate = new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate() + step
    );
    for (
      let attempts = 0;
      attempts < 366 && matchesDate(targetDate, disabled);
      attempts += 1
    ) {
      targetDate = new Date(
        targetDate.getFullYear(),
        targetDate.getMonth(),
        targetDate.getDate() + step
      );
    }

    const targetKey = dateKey(targetDate);
    const targetButton = dayButtonRefs.current.get(targetKey);
    if (targetButton && !targetButton.disabled) {
      targetButton.focus();
      return;
    }

    const newBaseMonth =
      targetDate < currentMonth
        ? startOfMonth(targetDate)
        : new Date(
            targetDate.getFullYear(),
            targetDate.getMonth() - monthCount + 1,
            1
          );
    changeMonth(newBaseMonth);
    setTimeout(() => {
      dayButtonRefs.current.get(targetKey)?.focus();
    }, 0);
  };

  const DayButton = components?.DayButton ?? CalendarDayButton;
  const weekdays = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(2024, 0, 7 + ((weekStartsOn + index) % 7));
    return new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(
      date
    );
  });

  return (
    <div
      className={cn("w-fit p-3 [--cell-size:--spacing(9)]", className)}
      data-slot="calendar"
      {...containerProps}
    >
      <div className="flex flex-col gap-4 sm:flex-row">
        {visibleMonths.map((visibleMonth, monthIndex) => {
          const weeks = getMonthWeeks(visibleMonth, fixedWeeks, weekStartsOn);
          const monthLabel = new Intl.DateTimeFormat(undefined, {
            month: "long",
            year: "numeric",
          }).format(visibleMonth);
          const yearOptions = Array.from(
            { length: 41 },
            (_, index) => visibleMonth.getFullYear() - 20 + index
          );
          const showPrevious = monthIndex === 0;
          const showNext = monthIndex === visibleMonths.length - 1;

          return (
            <section
              aria-label={monthLabel}
              className="flex flex-col gap-2"
              key={dateKey(visibleMonth)}
            >
              <header className="flex h-9 items-center justify-between gap-2">
                {showPrevious && (
                  <button
                    aria-label="Previous month"
                    className="text-muted-foreground hover:bg-accent hover:text-accent-foreground focus-visible:ring-ring/50 grid size-8 shrink-0 place-items-center rounded-lg transition-colors focus-visible:ring-[3px]"
                    onClick={() =>
                      changeMonth(
                        new Date(
                          currentMonth.getFullYear(),
                          currentMonth.getMonth() - 1,
                          1
                        )
                      )
                    }
                    type="button"
                  >
                    <span
                      aria-hidden="true"
                      className="size-2 rotate-[-45deg] border-t border-l"
                    />
                  </button>
                )}
                {captionLayout === "dropdown" ? (
                  <div className="flex min-w-0 items-center justify-center gap-1">
                    <label
                      className="sr-only"
                      htmlFor={`month-${dateKey(visibleMonth)}`}
                    >
                      Select month
                    </label>
                    <select
                      className="focus-visible:ring-ring/50 h-8 min-w-0 rounded-md bg-transparent px-1 text-sm font-medium outline-none focus-visible:ring-[3px]"
                      id={`month-${dateKey(visibleMonth)}`}
                      onChange={(event) =>
                        changeMonth(
                          new Date(
                            visibleMonth.getFullYear(),
                            Number(event.currentTarget.value),
                            1
                          )
                        )
                      }
                      value={visibleMonth.getMonth()}
                    >
                      {Array.from({ length: 12 }, (_, index) => {
                        const date = new Date(
                          visibleMonth.getFullYear(),
                          index,
                          1
                        );
                        const label =
                          formatters?.formatMonthDropdown?.(date) ??
                          new Intl.DateTimeFormat(undefined, {
                            month: "long",
                          }).format(date);
                        return (
                          <option key={index} value={index}>
                            {label}
                          </option>
                        );
                      })}
                    </select>
                    <label
                      className="sr-only"
                      htmlFor={`year-${dateKey(visibleMonth)}`}
                    >
                      Select year
                    </label>
                    <select
                      className="focus-visible:ring-ring/50 h-8 rounded-md bg-transparent px-1 text-sm font-medium outline-none focus-visible:ring-[3px]"
                      id={`year-${dateKey(visibleMonth)}`}
                      onChange={(event) =>
                        changeMonth(
                          new Date(
                            Number(event.currentTarget.value),
                            visibleMonth.getMonth(),
                            1
                          )
                        )
                      }
                      value={visibleMonth.getFullYear()}
                    >
                      {yearOptions.map((year) => (
                        <option key={year} value={year}>
                          {year}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <h2 className="flex-1 text-center text-sm font-medium">
                    {monthLabel}
                  </h2>
                )}
                {showNext && (
                  <button
                    aria-label="Next month"
                    className="text-muted-foreground hover:bg-accent hover:text-accent-foreground focus-visible:ring-ring/50 grid size-8 shrink-0 place-items-center rounded-lg transition-colors focus-visible:ring-[3px]"
                    onClick={() =>
                      changeMonth(
                        new Date(
                          currentMonth.getFullYear(),
                          currentMonth.getMonth() + 1,
                          1
                        )
                      )
                    }
                    type="button"
                  >
                    <span
                      aria-hidden="true"
                      className="size-2 rotate-45 border-t border-r"
                    />
                  </button>
                )}
                {!showPrevious && <span className="size-8 shrink-0" />}
                {!showNext && <span className="size-8 shrink-0" />}
              </header>

              <div
                aria-label={monthLabel}
                className={cn(
                  "grid gap-px",
                  showWeekNumber ? "grid-cols-8" : "grid-cols-7"
                )}
                role="grid"
              >
                <div className="contents" role="row" tabIndex={-1}>
                  {showWeekNumber && (
                    <div
                      aria-label="Week number"
                      className="text-muted-foreground grid size-(--cell-size) place-items-center text-xs"
                      role="columnheader"
                      tabIndex={-1}
                    >
                      Wk
                    </div>
                  )}
                  {weekdays.map((weekday, index) => (
                    <div
                      aria-label={weekday}
                      className="text-muted-foreground grid size-(--cell-size) place-items-center text-xs font-normal"
                      key={`${weekday}-${index}`}
                      role="columnheader"
                      tabIndex={-1}
                    >
                      {weekday.slice(0, 2)}
                    </div>
                  ))}
                </div>

                {weeks.map((week) => (
                  <div
                    className="contents"
                    key={dateKey(week[0])}
                    role="row"
                    tabIndex={-1}
                  >
                    {showWeekNumber && (
                      <div
                        aria-label={`Week ${getIsoWeekNumber(week[0])}`}
                        className="text-muted-foreground grid size-(--cell-size) place-items-center text-xs"
                        role="rowheader"
                        tabIndex={-1}
                      >
                        {getIsoWeekNumber(week[0])}
                      </div>
                    )}
                    {week.map((date) => {
                      const outside =
                        date.getMonth() !== visibleMonth.getMonth() ||
                        date.getFullYear() !== visibleMonth.getFullYear();
                      const isDisabled = matchesDate(date, disabled);
                      const range =
                        selected && !(selected instanceof Date)
                          ? selected
                          : undefined;
                      const rangeStart = isSameDay(date, range?.from);
                      const rangeEnd = isSameDay(date, range?.to);
                      const rangeMiddle =
                        range?.from !== undefined &&
                        range?.to !== undefined &&
                        isBeforeDay(range.from, date) &&
                        isBeforeDay(date, range.to);
                      const rangeConnected =
                        range?.from !== undefined &&
                        range?.to !== undefined &&
                        !isSameDay(range.from, range.to);
                      const isRangeMode = mode === "range";
                      const isInSelectedRange =
                        rangeStart || rangeMiddle || rangeEnd;
                      const isSelected = isRangeMode
                        ? rangeStart || rangeEnd
                        : isSameDay(
                            date,
                            selected instanceof Date ? selected : undefined
                          );
                      const weekdayColumn =
                        (date.getDay() - weekStartsOn + 7) % 7;
                      const dayModifiers: CalendarModifiers = {
                        disabled: isDisabled,
                        outside,
                        range_end: rangeEnd,
                        range_middle: rangeMiddle,
                        range_start: rangeStart,
                        selected: isSelected,
                        today: isSameDay(date, today),
                      };

                      for (const [name, matcher] of Object.entries(
                        customMatchers ?? {}
                      )) {
                        dayModifiers[name] = matchesDate(date, matcher);
                      }

                      const modifierClassName = Object.entries(dayModifiers)
                        .filter(([, active]) => active)
                        .map(([name]) => modifiersClassNames?.[name]);

                      return (
                        <div
                          aria-selected={
                            isRangeMode ? isInSelectedRange : isSelected
                          }
                          className={cn(
                            "relative grid place-items-center",
                            rangeConnected && isInSelectedRange && "bg-accent",
                            rangeConnected && rangeStart && "rounded-l-lg",
                            rangeConnected && rangeEnd && "rounded-r-lg",
                            rangeConnected &&
                              weekdayColumn < 6 &&
                              (rangeStart || rangeMiddle) &&
                              "after:bg-accent after:absolute after:inset-y-0 after:-right-px after:w-px after:content-['']",
                            rangeConnected &&
                              weekdayColumn > 0 &&
                              (rangeEnd || rangeMiddle) &&
                              "before:bg-accent before:absolute before:inset-y-0 before:-left-px before:w-px before:content-['']",
                            modifierClassName
                          )}
                          key={dateKey(date)}
                          role="gridcell"
                          tabIndex={-1}
                        >
                          <DayButton
                            aria-current={
                              dayModifiers.today ? "date" : undefined
                            }
                            className="size-(--cell-size)"
                            data-calendar-date={dateKey(date)}
                            day={{ date, displayMonth: visibleMonth }}
                            disabled={isDisabled}
                            modifiers={dayModifiers}
                            onClick={() => selectDate(date)}
                            onKeyDown={(event) => handleDayKeyDown(event, date)}
                            ref={(element) => {
                              if (element) {
                                dayButtonRefs.current.set(
                                  dateKey(date),
                                  element
                                );
                              } else {
                                dayButtonRefs.current.delete(dateKey(date));
                              }
                            }}
                            tabIndex={isSameDay(date, focusDate) ? 0 : -1}
                          >
                            {date.getDate()}
                          </DayButton>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

export { Calendar, CalendarDayButton };
