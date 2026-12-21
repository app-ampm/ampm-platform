/**
 * Days as AMPM writes them (docs/design/peacock-night.md §4): the day, a three-letter English month
 * and the year, "12 Feb 2027", and ranges that never repeat a month or year, "12–14 Feb 2027". The
 * months are a fixed list rather than Intl: a locale's short month can be "Sept", and a phone's
 * JavaScript engine need not carry the locale data at all. Data text sets the month in capitals
 * ("12–14 FEB 2027"); a sentence keeps it as a word ("Valid until 12 Feb 2027").
 */
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/** `text` for a date inside a sentence; `data` for a date set as data, with the month in capitals. */
export type DateStyle = "text" | "data";

/**
 * Which day a date-time names. `local`: the day it was on the device, as a timeline reads a moment.
 * `written`: the day its text writes, for a day picked on a calendar and sent as a date-time (a site
 * visit, a milestone's due date: midnight UTC), which a device west of Greenwich would otherwise show
 * as the day before.
 */
export type DayReading = "local" | "written";

export interface DateFormatOptions {
  /** `text` (the default): "12 Feb 2027"; `data`, for the `data` text variant: "12 FEB 2027". */
  readonly style?: DateStyle | undefined;
  /** `local` (the default) or `written`: which day a date-time names. A date is always as written. */
  readonly day?: DayReading | undefined;
}

/** A day on the calendar, `month` 1 for January. */
interface CalendarDay {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

/** The wire's `isoDate`: a day with no time and no zone. */
const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;
/** The wire's `isoDateTime`: a moment, to the minute or finer, in UTC or with an offset. */
const DATE_TIME =
  /^(\d{4})-(\d{2})-(\d{2})T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?$/;

function daysInMonth(year: number, month: number): number {
  const isLeapYear = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  if (month === 2) return isLeapYear ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

/** The year, month and day a match's first three groups write, if that day exists. */
function writtenDay(match: RegExpExecArray): CalendarDay | null {
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return null;
  return { year, month, day };
}

/** A moment is the day it was where the reader is: the device's calendar, as a timeline reads. */
function localDay(iso: string): CalendarDay | null {
  const moment = new Date(iso);
  if (Number.isNaN(moment.getTime())) return null;
  return { year: moment.getFullYear(), month: moment.getMonth() + 1, day: moment.getDate() };
}

/**
 * The day an ISO date or date-time names; null for anything else, rather than a guess. A date-only
 * value is the day as written and never becomes a Date: `new Date("2027-02-12")` is midnight UTC,
 * which a time zone west of Greenwich shows as the day before. A date-time must name a day that
 * exists, since engines roll "2027-02-30T10:00Z" over into March, and a moment that parses (no hour
 * 25), whichever way it is then read.
 */
function calendarDay(iso: string, reading: DayReading): CalendarDay | null {
  const dateOnly = DATE_ONLY.exec(iso);
  if (dateOnly) return writtenDay(dateOnly);
  const dateTime = DATE_TIME.exec(iso);
  const written = dateTime ? writtenDay(dateTime) : null;
  const local = written ? localDay(iso) : null;
  if (!local) return null;
  return reading === "written" ? written : local;
}

function dayAndMonth({ day, month }: CalendarDay, style: DateStyle): string {
  const name = MONTHS[month - 1] ?? "";
  return `${day} ${style === "data" ? name.toUpperCase() : name}`;
}

function fullDay(day: CalendarDay, style: DateStyle): string {
  return `${dayAndMonth(day, style)} ${day.year}`;
}

/**
 * A day: "12 Feb 2027", or "12 FEB 2027" as data. A date-only value ("2027-02-12") is the calendar
 * date it names in every time zone; a date-time ("2026-11-02T06:30:00.000Z") is the day it was on
 * the device, or with `day: "written"` the day its text writes, in every time zone. Anything else
 * comes back as given, so a bad value shows rather than a wrong day.
 *
 *   formatDay("2027-02-12")                           // "12 Feb 2027"
 *   formatDay(event.occurredAt, { style: "data" })    // "3 NOV 2026"
 *   formatDay(visit.scheduledAt, { day: "written" })  // "20 Jan 2027", from "2027-01-20T00:00:00.000Z"
 */
export function formatDay(iso: string, options: DateFormatOptions = {}): string {
  const day = calendarDay(iso, options.day ?? "local");
  return day ? fullDay(day, options.style ?? "text") : iso;
}

const twoDigits = (value: number): string => String(value).padStart(2, "0");

/**
 * A moment in the device's time, the day as data and the time on the 24-hour clock: "5 NOV 2026 ·
 * 18:02". Anything that is not a date-time comes back as given.
 *
 *   formatMoment(event.occurredAt) // "5 NOV 2026 · 18:02"
 */
export function formatMoment(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const time = `${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}`;
  return `${formatDay(iso, { style: "data" })} · ${time}`;
}

/**
 * The time of day on the device's 24-hour clock: "18:02"; empty for anything that is not a date-time.
 *
 *   clockTime(message.createdAt) // "11:47"
 */
export function clockTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return `${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}`;
}

const dayKey = (date: Date): string => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;

/**
 * "Today", "Yesterday", or the day itself ("12 Feb 2027"), on the device's calendar: the headings of
 * the notices inbox (CP-39) and of a chat thread (CP-42).
 *
 *   relativeDay(message.createdAt, new Date()) // "Today"
 */
export function relativeDay(iso: string, now: Date): string {
  const day = dayKey(new Date(iso));
  if (day === dayKey(now)) return "Today";
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  return day === dayKey(yesterday) ? "Yesterday" : formatDay(iso);
}

/** India is five and a half hours ahead of UTC all year: it keeps no summer time. */
const INDIA_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;

/**
 * The calendar day a moment falls on in India, "2026-12-21": the day AMPM's own books and limits count
 * by, whatever the device's zone or the server's. Days written this way compare as text.
 *
 *   indiaDay(new Date("2026-12-21T18:30:00.000Z")) // "2026-12-22", midnight in India
 *   indiaDay(paidAt) > indiaDay(new Date())        // a payment dated in the future
 */
export function indiaDay(moment: Date): string {
  return new Date(moment.getTime() + INDIA_OFFSET_MS).toISOString().slice(0, 10);
}

/**
 * Whether a calendar day ("2026-12-21") is over in India: a stay can't start on it any more, and an
 * offer can't be good until it (D-264). Today is not over, and the day must be a real one.
 *
 *   hasDayPassed("2026-12-20", new Date()) // true from midnight in India on the 21st
 */
export function hasDayPassed(day: string, now: Date): boolean {
  return day < indiaDay(now);
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Today in India, or a day counted from it, as a day picked on a form is stored: midnight UTC of that
 * day (a site visit, a booking step's due date), so a stored day compares with it as a Date.
 *
 *   indiaDate(new Date("2026-12-21T18:30:00.000Z"))    // 2026-12-22T00:00:00.000Z
 *   indiaDate(new Date("2026-12-21T18:30:00.000Z"), 1) // 2026-12-23T00:00:00.000Z
 */
export function indiaDate(now: Date, daysLater = 0): Date {
  return new Date(Date.parse(`${indiaDay(now)}T00:00:00.000Z`) + daysLater * DAY_MS);
}

/**
 * A span of days with nothing repeated, joined by an en dash: "12–14 Feb 2027", "28 Feb – 2 Mar
 * 2027", "30 Dec 2026 – 2 Jan 2027", one day when both ends fall on it ("12 Feb 2027"), and the
 * month in capitals as data ("12–14 FEB 2027"). The ends are read as `formatDay` reads them (with the
 * same `day` reading) and kept in the order given; when either cannot be read, both ends are written
 * out in full.
 *
 *   formatDayRange("2027-02-12", "2027-02-14")                    // "12–14 Feb 2027"
 *   formatDayRange("2027-02-28", "2027-03-02", { style: "data" }) // "28 FEB – 2 MAR 2027"
 */
export function formatDayRange(
  fromIso: string,
  toIso: string,
  options: DateFormatOptions = {},
): string {
  const style = options.style ?? "text";
  const reading = options.day ?? "local";
  const from = calendarDay(fromIso, reading);
  const to = calendarDay(toIso, reading);
  if (!from || !to) return `${formatDay(fromIso, options)} – ${formatDay(toIso, options)}`;
  if (from.year !== to.year) return `${fullDay(from, style)} – ${fullDay(to, style)}`;
  if (from.month !== to.month) return `${dayAndMonth(from, style)} – ${fullDay(to, style)}`;
  if (from.day !== to.day) return `${from.day}–${fullDay(to, style)}`;
  return fullDay(to, style);
}
