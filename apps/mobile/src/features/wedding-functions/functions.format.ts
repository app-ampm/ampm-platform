import {
  addDays,
  capitalised,
  countWord,
  dayOfWeek,
  endsNextDay,
  formatDay,
  formatDayRange,
  indiaDay,
  isIsoDate,
  type FunctionStatus,
  type FunctionVenue,
  type WeddingFunction,
  type WeddingProjectStaffView,
} from "@ampm/core";
import type { IconName, StatusTone } from "@ampm/ui";

import { holdsWords } from "@/features/weddings/wedding-places.format";

/*
 * The words of a wedding's functions (TW-34, TW-35): when and where each is, and where it stands. Times are
 * on the 24-hour clock, as the team's boards write them. No fetching.
 */

interface StatusLook {
  readonly label: string;
  readonly tone: StatusTone;
  readonly icon: IconName;
}

const STATUS: Readonly<Record<FunctionStatus, StatusLook>> = {
  planned: { label: "Planned", tone: "info", icon: "clock" },
  confirmed: { label: "Confirmed", tone: "success", icon: "check-circle" },
  cancelled: { label: "Cancelled", tone: "neutral", icon: "x-circle" },
};

/** What it says once it was: that it was confirmed is no news any more. */
const OVER: StatusLook = { label: "Over", tone: "neutral", icon: "check" };

type Standing = Pick<WeddingFunction, "status" | "functionDate" | "startTime" | "endTime">;

/** From the morning after the day it ends on, so that one which runs late never says so while it goes on. */
function isOver({ functionDate, startTime, endTime }: Standing, now: Date): boolean {
  const isPastMidnight = startTime !== null && endTime !== null && endsNextDay(startTime, endTime);
  return indiaDay(now) > (isPastMidnight ? addDays(functionDate, 1) : functionDate);
}

/** Where a function stands, as its chip or its card reads. */
export function functionStatus(fn: Standing, now: Date = new Date()): StatusLook {
  return fn.status !== "cancelled" && isOver(fn, now) ? OVER : STATUS[fn.status];
}

/** What a function that is not there means, or one of a wedding that is not this person's. */
export const FUNCTION_NOT_FOUND = {
  title: "This function isn’t here",
  description: "The link may be old, or it was taken off the wedding.",
} as const;

type Times = Pick<WeddingFunction, "startTime" | "endTime">;

/** "19:30 to 01:00", "From 19:30"; undefined while it has no time. */
export function clockSpan({ startTime, endTime }: Times): string | undefined {
  if (startTime === null) return undefined;
  return endTime === null ? `From ${startTime}` : `${startTime} to ${endTime}`;
}

/** The same, with what to say while it has none. */
export const timeWords = (times: Times): string => clockSpan(times) ?? "No time yet";

/**
 * "The Pichola Ballroom, The Lake Pavilion"; a venue outside the hotels is its name alone. One cancelled
 * before it had a venue gets none, and nothing is said of it.
 */
export function venueWords({ venue, status }: Pick<WeddingFunction, "venue" | "status">) {
  if (!venue) return status === "cancelled" ? undefined : "No venue yet";
  return venue.hotelName ? `${venue.name}, ${venue.hotelName}` : venue.name;
}

/** The sentence under a function's name: "Saturday 13 February, 19:30 to 01:00. Lakeside Lawn, 236 guests." */
export function functionSentence(fn: WeddingFunction): string {
  const { functionDate, venue, guestEstimate, status } = fn;
  const noVenue = status === "cancelled" ? null : "No venue yet";
  const time = clockSpan(fn)?.replace("From", "from") ?? "no time yet";
  const when = `${dayOfWeek(functionDate)}, ${time}`;
  const guests = guestEstimate === null ? null : guestWords(guestEstimate);
  const where = [venue?.name ?? noVenue, guests].filter(Boolean).join(", ");
  return where === "" ? `${when}.` : `${when}. ${where}.`;
}

/** "1 guest", "1,200 guests". */
export const guestWords = (guests: number): string =>
  guests === 1 ? "1 guest" : `${guests.toLocaleString("en-IN")} guests`;

/** What a screen reader hears for a function of a list, whose day is the heading over it. */
export function functionSummary(fn: WeddingFunction): string {
  const { label } = functionStatus(fn);
  return [fn.name, timeWords(fn), venueWords(fn), label].filter(Boolean).join(", ");
}

export interface FunctionDay {
  readonly day: string;
  readonly functions: readonly WeddingFunction[];
}

/** The functions under their days, in the order the server gives them. */
export function functionsByDay(functions: readonly WeddingFunction[]): readonly FunctionDay[] {
  const days = [...new Set(functions.map(({ functionDate }) => functionDate))];
  return days.map((day) => ({
    day,
    functions: functions.filter(({ functionDate }) => functionDate === day),
  }));
}

/** "Four functions over three days, and one cancelled": what the list holds, in a line. */
export function functionsCount(functions: readonly WeddingFunction[]): string {
  const standing = functions.filter(({ status }) => status !== "cancelled");
  const cancelled = functions.length - standing.length;
  const days = functionsByDay(standing).length;
  const count = `${countWord(standing.length)} ${standing.length === 1 ? "function" : "functions"}`;
  const over = standing.length > 1 && days > 1 ? ` over ${countWord(days)} days` : "";
  const gone = cancelled > 0 ? `, and ${countWord(cancelled)} cancelled` : "";
  return capitalised(`${count}${over}${gone}`);
}

type Room = Pick<FunctionVenue, "name" | "capacity">;

/** What a venue holds, and that it is too few for the guests expected; undefined while it is not written. */
export function roomWords({ capacity }: Room, guests: number | null): string | undefined {
  if (capacity === null) return undefined;
  const holds = holdsWords(capacity);
  return guests !== null && guests > capacity ? `${holds}, fewer than the guests expected` : holds;
}

/**
 * That a day isn't one of the wedding's: allowed while its dates are rough, and worth a second look. Undefined for a
 * day of the wedding, or none.
 *
 * @example
 * outsideWords("2027-04-14", wedding); // "Outside the wedding’s days, 10 to 12 Apr 2027"
 */
export function outsideWords(
  day: string,
  { dateFrom, dateTo }: Pick<WeddingProjectStaffView, "dateFrom" | "dateTo">,
): string | undefined {
  if (!isIsoDate(day) || (day >= dateFrom && day <= dateTo)) return undefined;
  return `Outside the wedding’s days, ${formatDayRange(dateFrom, dateTo)}`;
}

/** "Cancelled on 3 Nov 2026" */
export const cancelledWords = (cancelledAt: string): string =>
  `Cancelled on ${formatDay(cancelledAt)}`;
