import {
  dayInFull,
  formatDay,
  indiaClock,
  indiaDate,
  indiaDay,
  ON_SITE_ROLE_WORDS,
  shiftDay,
  shortDayOfWeek,
  type DayFunction,
  type Shift,
} from "@ampm/core";

import { PdfSheet } from "../../pdf/pdf-sheet.js";
import type { PdfTable } from "../../pdf/pdf-table.js";

const KIND = "Staff roster";

/** What a roster is printed from: the functions in their order, and every shift that stands. */
export interface RosterPaper {
  readonly wedding: string;
  readonly functions: readonly DayFunction[];
  readonly shifts: readonly Shift[];
}

/** Some shifts under one heading: a function's, or those of a day that are at none. */
interface Part {
  readonly title: string;
  readonly note: string;
  readonly day: string;
  readonly shifts: readonly Shift[];
}

const whenOf = ({ functionDate, startTime, venue }: DayFunction): string =>
  [dayInFull(functionDate), startTime, venue].filter(Boolean).join(", ");

function partsOf({ functions, shifts }: RosterPaper): Part[] {
  const atOne = functions.map((fn) => ({
    title: fn.name,
    note: whenOf(fn),
    day: fn.functionDate,
    shifts: shifts.filter(({ functionId }) => functionId === fn.id),
  }));
  const known = new Set(functions.map(({ id }) => id));
  const atNone = shifts.filter(({ functionId }) => functionId === null || !known.has(functionId));
  const besides = [...new Set(atNone.map(({ startsAt }) => shiftDay(startsAt)))].map((day) => ({
    title: "At no function",
    note: dayInFull(day),
    day,
    shifts: atNone.filter(({ startsAt }) => shiftDay(startsAt) === day),
  }));
  return [...atOne, ...besides].filter((part) => part.shifts.length > 0);
}

/** A shift on another day than its function's, such as the setting up, says which. */
function timesOf({ startsAt, endsAt }: Shift, day: string): string {
  const times = `${indiaClock(startsAt)} to ${indiaClock(endsAt)}`;
  const own = shiftDay(startsAt);
  return own === day ? times : `${shortDayOfWeek(own)}, ${times}`;
}

const tableOf = ({ shifts, day }: Part): PdfTable => ({
  columns: [
    { header: "Who", share: 4 },
    { header: "As", share: 3 },
    { header: "When", share: 3 },
  ],
  rows: shifts.map((shift) => ({
    cells: [shift.person.name, ON_SITE_ROLE_WORDS[shift.role], timesOf(shift, day)],
    ...(shift.notes === null ? {} : { detail: shift.notes }),
  })),
  detailUnder: 0,
});

/**
 * A wedding's roster on paper, function by function (TW-72). The same roster on the same day is the same file to the byte.
 *
 * @example
 * const bytes = await renderRoster({ wedding, functions, shifts }, new Date());
 */
export function renderRoster(paper: RosterPaper, now: Date): Promise<Buffer> {
  const foot = `For AMPM’s team only, as it stood on ${formatDay(indiaDay(now))}.`;
  const sheet = new PdfSheet({
    title: `${KIND}, ${paper.wedding}`,
    madeOn: indiaDate(now),
    foot,
  });
  sheet.masthead(KIND);
  sheet.title(paper.wedding);
  for (const part of partsOf(paper)) {
    sheet.heading(part.title);
    sheet.note(part.note);
    sheet.y += 4;
    sheet.table(tableOf(part));
  }
  return sheet.finish();
}
