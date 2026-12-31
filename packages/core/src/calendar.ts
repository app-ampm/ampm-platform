import { isIsoDate } from "./forms";

/** One month of a calendar; January is 1. */
export interface CalendarMonth {
  readonly year: number;
  readonly month: number;
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

/** The days of a week as a calendar in India prints them, Sunday first. */
export const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

const DAYS_IN_WEEK = 7;

const isoOf = (year: number, month: number, day: number): string =>
  [
    String(year).padStart(4, "0"),
    String(month).padStart(2, "0"),
    String(day).padStart(2, "0"),
  ].join("-");

/** The number a month's name stands for, whole or cut short ("Feb", "sept"); 0 for no month. */
const monthNumber = (name: string): number =>
  MONTH_NAMES.findIndex((month) => month.toLowerCase().startsWith(name.toLowerCase())) + 1;

/** "14/2/2027", "14-02-2027", "14.02.2027": the day first, as India writes it. */
const DAY_FIRST = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/;
/** "14 Feb 2027", "14th February, 2027", "14-Feb-2027". */
const DAY_IN_WORDS = /^(\d{1,2})(?:st|nd|rd|th)?[\s-]+([a-z]{3,9})\.?,?[\s-]+(\d{4})$/i;

/**
 * The day someone typed, as YYYY-MM-DD, however they wrote it; null when it is not a whole, real day.
 * Two numbers are read day first ("2/1/2027" is 2 January), and a year needs its four figures.
 *
 *   readDay("14 Feb 2027") // "2027-02-14"
 *   readDay("14/2/2027")   // "2027-02-14"
 *   readDay("31 Feb 2027") // null
 */
export function readDay(text: string): string | null {
  const written = text.trim();
  if (isIsoDate(written)) return written;
  const numbers = DAY_FIRST.exec(written);
  const parts = numbers ?? DAY_IN_WORDS.exec(written);
  if (!parts) return null;
  const [, day = "", month = "", year = ""] = parts;
  const iso = isoOf(Number(year), numbers ? Number(month) : monthNumber(month), Number(day));
  return isIsoDate(iso) ? iso : null;
}

/** The month a YYYY-MM-DD day falls in. */
export function monthOf(day: string): CalendarMonth {
  return { year: Number(day.slice(0, 4)), month: Number(day.slice(5, 7)) };
}

/** The month so many months on, or back: `addMonths({ year: 2026, month: 12 }, 1)` is January 2027. */
export function addMonths({ year, month }: CalendarMonth, by: number): CalendarMonth {
  const months = year * 12 + (month - 1) + by;
  return { year: Math.floor(months / 12), month: (months % 12) + 1 };
}

/** A calendar's heading: "February 2027". */
export function monthTitle({ year, month }: CalendarMonth): string {
  return `${MONTH_NAMES[month - 1] ?? ""} ${year}`;
}

const weekdayOf = (day: string): string =>
  WEEKDAY_NAMES[new Date(`${day}T00:00:00.000Z`).getUTCDay()] ?? "";

/** A day in full, as a screen reader should say it: "Sunday 14 February 2027". */
export function dayInFull(day: string): string {
  return `${weekdayOf(day)} ${Number(day.slice(8, 10))} ${monthTitle(monthOf(day))}`;
}

/** The same without its year, for a day of a wedding whose year is known: "Sunday 14 February". */
export function dayOfWeek(day: string): string {
  return dayInFull(day).replace(/ \d{4}$/, "");
}

/** The same cut short, for a tile or a line that also has a time: "Sun 14 Feb". */
export function shortDayOfWeek(day: string): string {
  const [weekday = "", date = "", month = ""] = dayOfWeek(day).split(" ");
  return `${weekday.slice(0, 3)} ${date} ${month.slice(0, 3)}`;
}

/**
 * A month's days in rows of a week from Sunday, each as YYYY-MM-DD, with null where a week starts or
 * ends in another month.
 *
 *   monthWeeks({ year: 2027, month: 2 })[0] // [null, "2027-02-01", "2027-02-02", …]
 */
export function monthWeeks({
  year,
  month,
}: CalendarMonth): readonly (readonly (string | null)[])[] {
  const before = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const weeks = Math.ceil((before + days) / DAYS_IN_WEEK);
  return Array.from({ length: weeks }, (_, week) =>
    Array.from({ length: DAYS_IN_WEEK }, (_unused, weekday) => {
      const day = week * DAYS_IN_WEEK + weekday - before + 1;
      return day >= 1 && day <= days ? isoOf(year, month, day) : null;
    }),
  );
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** The day so many days on, or back: `addDays("2027-02-28", 1)` is "2027-03-01". */
export function addDays(day: string, by: number): string {
  return new Date(Date.parse(`${day}T00:00:00.000Z`) + by * DAY_MS).toISOString().slice(0, 10);
}

/**
 * How many days on `to` is from `from`; less than nought when it is before it.
 *
 * @example
 * daysBetween("2027-02-12", "2027-02-14"); // 2
 */
export const daysBetween = (from: string, to: string): number =>
  Math.round((Date.parse(`${to}T00:00:00.000Z`) - Date.parse(`${from}T00:00:00.000Z`)) / DAY_MS);

/**
 * The same day so many months on, or the last day of a month that is too short for it.
 *
 * @example
 * monthsAfter("2028-08-31", 6); // "2029-02-28"
 */
export function monthsAfter(day: string, by: number): string {
  const { year, month } = addMonths(monthOf(day), by);
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return isoOf(year, month, Math.min(Number(day.slice(8, 10)), last));
}

/**
 * The week a day is in, from Monday to Sunday: the team's calendar keeps a weekend, when most weddings are, in one
 * piece. The month a day is picked from starts on Sunday (`monthWeeks`).
 *
 *   weekFrom("2027-04-22") // ["2027-04-19", …, "2027-04-25"]
 */
export function weekFrom(day: string): readonly string[] {
  const sinceMonday =
    (new Date(`${day}T00:00:00.000Z`).getUTCDay() + DAYS_IN_WEEK - 1) % DAYS_IN_WEEK;
  const monday = addDays(day, -sinceMonday);
  return Array.from({ length: DAYS_IN_WEEK }, (_, index) => addDays(monday, index));
}

/**
 * The weeks a month touches, each whole and from Monday, so the first and the last may hold days of the months
 * beside it.
 *
 *   monthInWeeks({ year: 2026, month: 11 })[0] // ["2026-10-26", …, "2026-11-01"]
 */
export function monthInWeeks({ year, month }: CalendarMonth): readonly (readonly string[])[] {
  const last = isoOf(year, month, new Date(Date.UTC(year, month, 0)).getUTCDate());
  const weeks: (readonly string[])[] = [];
  let week = weekFrom(isoOf(year, month, 1));
  while ((week[0] ?? last) <= last) {
    weeks.push(week);
    week = weekFrom(addDays(week[0] ?? last, DAYS_IN_WEEK));
  }
  return weeks;
}
