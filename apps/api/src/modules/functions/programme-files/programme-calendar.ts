import { indiaDate } from "@ampm/core";

import { writeCalendar, type CalendarEvent } from "../../../calendar/calendar-file.js";
import { calendarWhen } from "../../../calendar/calendar-when.js";
import type { ProgrammeOf } from "./programme-sheet.js";
import { aboutOf, lineTime, whereOf, type ProgrammeFunction } from "./programme-words.js";

const toEvent = (fn: ProgrammeFunction, wedding: string): CalendarEvent => ({
  id: `${fn.id}@ampm`,
  title: `${fn.name}, ${wedding}`,
  when: calendarWhen({ day: fn.functionDate, time: fn.startTime, until: fn.endTime }),
  place: whereOf(fn),
  notes: [
    ...aboutOf(fn),
    ...(fn.programme ?? []).map((line) => `${lineTime(line)}: ${line.title}`),
  ],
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
