import { endsNextDay, indiaDate, indiaMoment, type ClientFunctionDetail } from "@ampm/core";

import {
  writeCalendar,
  type CalendarEvent,
  type CalendarWhen,
} from "../../../calendar/calendar-file.js";
import { aboutOf, lineTime, whereOf } from "./programme-words.js";
import type { ProgrammeOf } from "./programme-sheet.js";

const DAY_MS = 24 * 60 * 60 * 1000;

/** From when until when, past midnight included: the whole day while it has no time. */
function whenIs({ functionDate, startTime, endTime }: ClientFunctionDetail): CalendarWhen {
  if (startTime === null) return { day: functionDate };
  const from = indiaMoment(functionDate, startTime);
  if (endTime === null) return { from, until: null };
  const until = indiaMoment(functionDate, endTime);
  const isNextDay = endsNextDay(startTime, endTime);
  return { from, until: isNextDay ? new Date(until.getTime() + DAY_MS) : until };
}

const toEvent = (fn: ClientFunctionDetail, wedding: string): CalendarEvent => ({
  id: `${fn.id}@ampm`,
  title: `${fn.name}, ${wedding}`,
  when: whenIs(fn),
  place: whereOf(fn),
  notes: [...aboutOf(fn), ...fn.programme.map((line) => `${lineTime(line)}: ${line.title}`)],
  isCertain: fn.status === "confirmed",
});

/**
 * The days of a wedding for a phone's calendar, an event for each function (D-339).
 *
 * @example
 * programmeCalendar({ wedding: "Rhea & Aarav", functions: [sangeet] }, new Date());
 */
export const programmeCalendar = ({ wedding, functions }: ProgrammeOf, now: Date): Buffer =>
  writeCalendar({
    name: wedding,
    madeOn: indiaDate(now),
    events: functions.map((fn) => toEvent(fn, wedding)),
  });
