import {
  addDays,
  addMonths,
  formatDayRange,
  monthInWeeks,
  monthOf,
  monthTitle,
  weekFrom,
  type CalendarMonth,
} from "@ampm/core";

/* The days the team's calendar shows at once (TW-02, D-341): a month or a week, from Monday. No fetching. */

export type CalendarView = "month" | "week";

export const CALENDAR_VIEWS = [
  { value: "month", label: "Month" },
  { value: "week", label: "Week" },
] as const satisfies readonly { readonly value: CalendarView; readonly label: string }[];

export const isCalendarView = (value: string): value is CalendarView =>
  value === "month" || value === "week";

export interface CalendarPeriod {
  readonly view: CalendarView;
  readonly from: string;
  readonly to: string;
  /** "November 2026", or "2 to 8 Nov 2026". */
  readonly title: string;
  /** Whole weeks: a month's first and last may hold days of the months beside it. */
  readonly weeks: readonly (readonly string[])[];
}

const isIn = (day: string, { year, month }: CalendarMonth): boolean => {
  const its = monthOf(day);
  return its.year === year && its.month === month;
};

/** A month's own days, the first to the last. */
const daysOf = (month: CalendarMonth): string[] =>
  monthInWeeks(month)
    .flat()
    .filter((day) => isIn(day, month));

/**
 * The month or the week a day is in.
 *
 * @example
 * periodOf("week", "2026-11-06"); // from "2026-11-02" to "2026-11-08"
 */
export function periodOf(view: CalendarView, day: string): CalendarPeriod {
  if (view === "week") {
    const week = weekFrom(day);
    const [from = day, to = day] = [week[0], week.at(-1)];
    return { view, from, to, title: formatDayRange(from, to), weeks: [week] };
  }
  const month = monthOf(day);
  const days = daysOf(month);
  const [from = day, to = day] = [days[0], days.at(-1)];
  return { view, from, to, title: monthTitle(month), weeks: monthInWeeks(month) };
}

/** A day in the period before or after: the first of that month, or the same day of that week. */
export function stepFrom({ view, from }: CalendarPeriod, by: 1 | -1): string {
  return view === "week"
    ? addDays(from, by * 7)
    : (daysOf(addMonths(monthOf(from), by))[0] ?? from);
}

export const isWithin = (day: string, { from, to }: CalendarPeriod): boolean =>
  from <= day && day <= to;
