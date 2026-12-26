import { z } from "zod";

import { isoDateTime, uuid } from "./common";
import { onSiteRole } from "./roster";

/*
 * The team's calendar (TW-02, D-341): what is on over some days, of the weddings the reader opens and of their own
 * work. Titles, days and times, and what opens each: never an amount, a contact or a note.
 */

const day = z.iso.date();
/** A time of day in India, "19:30". */
const clock = z.string().regex(/^\d{2}:\d{2}$/);

/** The most days one page of a calendar has: a month, with the ends of its first and last weeks. */
export const CALENDAR_DAYS_MOST = 42;

const DAY_MS = 24 * 60 * 60 * 1000;
const daysIn = (from: string, to: string): number =>
  (Date.parse(to) - Date.parse(from)) / DAY_MS + 1;

export const teamCalendarQuery = z
  .object({ from: day, to: day })
  .strict()
  .refine(({ from, to }) => to >= from, {
    path: ["to"],
    message: "The last day is the first or later",
  })
  .refine(({ from, to }) => daysIn(from, to) <= CALENDAR_DAYS_MOST, {
    path: ["to"],
    message: `Ask for ${CALENDAR_DAYS_MOST} days or fewer`,
  });
export type TeamCalendarQuery = z.infer<typeof teamCalendarQuery>;

const named = z.object({ id: uuid, name: z.string() }).strict();

/** What every entry has. `id` is the record it is about; a wedding has an entry on each of its days. */
const entry = z
  .object({
    id: uuid,
    day,
    /** Null for something of the whole day, and while nobody has said the time. */
    time: clock.nullable(),
    title: z.string(),
    /** The reader's to see to: their own task, a visit they look after, or a wedding they are on the team of. */
    isMine: z.boolean(),
  })
  .strict();

const ofWedding = entry.extend({ wedding: named });

export const calendarFunction = ofWedding.extend({
  kind: z.literal("function"),
  /** The next morning's when it is earlier than the start (`endsNextDay`). */
  until: clock.nullable(),
  typeKey: z.string(),
  isConfirmed: z.boolean(),
});

/** A day of a wedding that has no function on it yet; its title is the wedding's name. */
export const calendarWeddingDay = ofWedding.extend({ kind: z.literal("wedding") });

export const calendarVisit = entry.extend({
  kind: z.literal("visit"),
  wedding: named.nullable(),
  /** The enquiry it belongs to, where it is looked after. */
  enquiryId: uuid,
  /** Whose visit it is. */
  client: z.string(),
  isConfirmed: z.boolean(),
});

export const calendarTask = entry.extend({
  kind: z.literal("task"),
  wedding: named.nullable(),
  owner: z.string(),
});

/** The day a family's next payment is due by. */
export const calendarPayment = ofWedding.extend({ kind: z.literal("payment") });

/** The day a family was asked to answer by. */
export const calendarAnswer = ofWedding.extend({ kind: z.literal("answer") });

/**
 * The reader's own shift at a wedding, once they were sent it (D-409); its title is the function's name, or what they are
 * there for. Only while the wedding day is on: an older app does not know the kind.
 */
export const calendarShift = ofWedding.extend({
  kind: z.literal("shift"),
  /** The next morning's when it is no later than the start. */
  until: clock,
  role: onSiteRole,
});

export const calendarEntry = z.discriminatedUnion("kind", [
  calendarFunction,
  calendarShift,
  calendarWeddingDay,
  calendarVisit,
  calendarTask,
  calendarPayment,
  calendarAnswer,
]);
export type CalendarEntry = z.infer<typeof calendarEntry>;
export type CalendarKind = CalendarEntry["kind"];

/** By day, and on a day what has no time first. */
export const teamCalendar = z.object({ entries: z.array(calendarEntry) }).strict();
export type TeamCalendar = z.infer<typeof teamCalendar>;

/*
 * The private link that puts it in the calendar of a person's own phone (architecture §10). Whoever has the link
 * reads it without signing in, so it is shown once, when it is made, and ends when the person says so.
 */

/** Null while the person has no link. */
export const calendarLink = z.object({ madeAt: isoDateTime.nullable() }).strict();
export type CalendarLink = z.infer<typeof calendarLink>;

/** A new link: `path` is the address on the API, with its secret, and is never answered again. */
export const newCalendarLink = z.object({ madeAt: isoDateTime, path: z.string() }).strict();
export type NewCalendarLink = z.infer<typeof newCalendarLink>;
