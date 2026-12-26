import { indiaMoment } from "./dates";

/*
 * Times of day at a wedding (module F, slice 1f): "19:30" on the clock where the wedding is, with no day and
 * no zone. A function belongs to one day and may run past its midnight, so an end earlier on the clock than
 * its start is the next morning's.
 */

/** A time of day as the wire carries it: hours and minutes on the 24-hour clock. */
export const CLOCK_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

const DAY = 24 * 60;
const MINUTE_MS = 60_000;
/** The longest something that runs past midnight may last. Longer than this is a slip of the hand. */
const LONGEST_PAST_MIDNIGHT = 16 * 60;
/** How long before a function starts its own programme may begin: guests arriving, the room being set. */
const LEAD = 6 * 60;
/** Where the day is taken to turn while a function has no start time: 4 in the morning. */
const TURN_WITH_NO_START = 4 * 60;

/** How far into its day a time of day falls: "13:05" is 785. */
export function minutesOf(time: string): number {
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

/**
 * How long something takes, on the team's own pages: "45 min", "2 h", "1 h 30 min".
 *
 * @example
 * lastingWords(90); // "1 h 30 min"
 */
export function lastingWords(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const said = [hours > 0 && `${hours} h`, rest > 0 && `${rest} min`];
  return said.filter(Boolean).join(" ") || "0 min";
}

/**
 * Whether something that starts at `start` can end at `end`: later the same day, or past midnight within 16
 * hours. "19:30" to "01:00" is a Sangeet; "19:30" to "18:00" is a mistake.
 *
 * @example
 * endsAfter("19:30", "01:00"); // true
 * endsAfter("19:30", "18:00"); // false
 */
export function endsAfter(start: string, end: string): boolean {
  const from = minutesOf(start);
  const to = minutesOf(end);
  return to > from || (to < from && to + DAY - from <= LONGEST_PAST_MIDNIGHT);
}

/**
 * Whether something that starts at `start` and ends at `end` runs past midnight.
 *
 * @example
 * endsNextDay("19:30", "01:00"); // true
 */
export function endsNextDay(start: string, end: string): boolean {
  return minutesOf(end) < minutesOf(start);
}

/**
 * How far into a function's day a time falls, to put its programme in order: 00:30 comes after 23:45 at a
 * Sangeet that starts at 19:30, and guests arriving at 19:00 come first. The day turns six hours before the
 * function starts, or at 4 in the morning while it has no start time.
 *
 * @example
 * items.sort((a, b) => intoFunction(a.startTime, "19:30") - intoFunction(b.startTime, "19:30"));
 */
export function intoFunction(time: string, functionStart: string | null): number {
  const turn = functionStart === null ? TURN_WITH_NO_START : minutesOf(functionStart) - LEAD;
  return (minutesOf(time) - turn + 2 * DAY) % DAY;
}

/**
 * The moment a line of a function's programme is at, as `intoFunction` puts it in order: 00:30 at a Sangeet that starts
 * at 19:30 is the next morning's.
 *
 * @example
 * momentInFunction({ functionDate: "2027-02-13", startTime: "19:30" }, "00:30"); // 2027-02-13T19:00:00.000Z
 */
export function momentInFunction(
  { functionDate, startTime }: { readonly functionDate: string; readonly startTime: string | null },
  time: string,
): Date {
  const turn = startTime === null ? TURN_WITH_NO_START : minutesOf(startTime) - LEAD;
  const minutes = turn + intoFunction(time, startTime);
  return new Date(indiaMoment(functionDate, "00:00").getTime() + minutes * MINUTE_MS);
}

/** "19:30", "19.30", "1930", "9": hours and minutes on the 24-hour clock, or the hour alone. */
const ON_24_HOURS = /^(\d{1,2})(?:[:. ]?([0-5]\d))?$/;
/** "7:30 pm", "7.30pm", "7 p.m.". */
const ON_12_HOURS = /^(\d{1,2})(?:[:. ]?([0-5]\d))?\s*([ap])\.?\s?m\.?$/i;

const HALF_DAY = 12;

/** The hour on the 24-hour clock; null for one no clock shows ("13 pm", "0 am"). */
function hourOf(hour: number, half: string | undefined): number | null {
  if (half === undefined) return hour <= 23 ? hour : null;
  if (hour < 1 || hour > HALF_DAY) return null;
  return (hour % HALF_DAY) + (half.toLowerCase() === "p" ? HALF_DAY : 0);
}

/**
 * The time someone typed, as the wire carries it, however they wrote it; null when it is not a whole time.
 * Without am or pm it is read on the 24-hour clock, so "7:30" is the morning's.
 *
 *   readTime("7:30 pm") // "19:30"
 *   readTime("1930")    // "19:30"
 *   readTime("25:00")   // null
 */
export function readTime(text: string): string | null {
  const written = text.trim();
  const parts = ON_24_HOURS.exec(written) ?? ON_12_HOURS.exec(written);
  if (!parts) return null;
  const [, hours = "", minutes = "00", half] = parts;
  const hour = hourOf(Number(hours), half);
  return hour === null ? null : `${String(hour).padStart(2, "0")}:${minutes}`;
}

/**
 * A time of day as a family says it: "4 pm", "7:30 pm", "12 noon". The team's own pages keep the 24-hour
 * clock.
 *
 * @example
 * spokenTime("19:30"); // "7:30 pm"
 */
export function spokenTime(time: string): string {
  if (time === "12:00") return "12 noon";
  if (time === "00:00") return "12 midnight";
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  const hour = hours % HALF_DAY === 0 ? HALF_DAY : hours % HALF_DAY;
  const past = minutes === 0 ? "" : `:${String(minutes).padStart(2, "0")}`;
  return `${hour}${past} ${hours < HALF_DAY ? "am" : "pm"}`;
}

/**
 * From when until when, as a family says it: "4 pm to 8 pm"; "From 4 pm" while nobody has said when it ends.
 *
 * @example
 * spokenSpan({ startTime: "16:00", endTime: "20:00" }); // "4 pm to 8 pm"
 */
export function spokenSpan({
  startTime,
  endTime,
}: {
  readonly startTime: string | null;
  readonly endTime: string | null;
}): string {
  if (startTime === null) return "Time to come";
  const from = spokenTime(startTime);
  return endTime === null ? `From ${from}` : `${from} to ${spokenTime(endTime)}`;
}
