import { endsNextDay, indiaMoment } from "@ampm/core";

import type { CalendarWhen } from "./calendar-file.js";

const DAY_MS = 24 * 60 * 60 * 1000;

/** A day, and the times of day in India something of it runs between; null while nobody has said one. */
export interface DayAndTimes {
  readonly day: string;
  readonly time: string | null;
  readonly until: string | null;
}

/**
 * From when until when, for a calendar file, past midnight included: the whole day while it has no time.
 *
 * @example
 * calendarWhen({ day: "2027-02-13", time: "19:30", until: "01:00" }); // until 01:00 on the 14th
 */
export function calendarWhen({ day, time, until }: DayAndTimes): CalendarWhen {
  if (time === null) return { day };
  const from = indiaMoment(day, time);
  if (until === null) return { from, until: null };
  const end = indiaMoment(day, until);
  return { from, until: endsNextDay(time, until) ? new Date(end.getTime() + DAY_MS) : end };
}
