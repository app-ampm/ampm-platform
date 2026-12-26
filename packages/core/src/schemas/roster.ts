import { z } from "zod";

import { isoDateTime, optionalText, uuid } from "./common";
import { dayChange, dayFunction, dayPerson } from "./wedding-day";

/*
 * Who of AMPM's is where at a wedding, and from when to when (module M, phase 4, TW-72, D-409). Whoever runs the wedding
 * reads all of it; everybody else on it their own times, once they have been sent.
 */

/** What somebody is there for. */
export const onSiteRole = z.enum([
  "function_lead",
  "hospitality_desk",
  "guests",
  "vendor_liaison",
  "production",
  "design",
  "transport",
  "floater",
]);
export type OnSiteRole = z.infer<typeof onSiteRole>;

/** What each is called, on the roster's page, on paper and in a calendar alike. */
export const ON_SITE_ROLE_WORDS: Readonly<Record<OnSiteRole, string>> = {
  function_lead: "Function lead",
  hospitality_desk: "Hospitality desk",
  guests: "Guests",
  vendor_liaison: "Vendors",
  production: "Production",
  design: "Design",
  transport: "Cars",
  floater: "Where needed",
};

/** Where a shift is: `confirmed` once whoever is on it was sent its times as they stand. */
export const shiftStatus = z.enum(["planned", "confirmed", "on_duty", "off_duty", "cancelled"]);
export type ShiftStatus = z.infer<typeof shiftStatus>;

export const MAX_SHIFTS = 500;
const NOTES_MAX = 1000;
const HOUR_MS = 60 * 60 * 1000;
/** The longest one shift may be, in hours. Longer than this is a slip of the hand. */
const LONGEST_SHIFT = 24;

export const shift = z
  .object({
    id: uuid,
    person: dayPerson,
    /** Null for somebody who is there for the whole wedding, such as at the desk for guests. */
    functionId: uuid.nullable(),
    role: onSiteRole,
    startsAt: isoDateTime,
    endsAt: isoDateTime,
    notes: z.string().nullable(),
    status: shiftStatus,
    /** Something of it is new to whoever is on it; always false for those who don't write the roster. */
    isToTell: z.boolean(),
    /** When they said that they are there, and that they went. */
    onDutyAt: isoDateTime.nullable(),
    offDutyAt: isoDateTime.nullable(),
    version: z.number().int().positive(),
  })
  .strict();
export type Shift = z.infer<typeof shift>;

/** When somebody is at another wedding. Which one is not said: the reader may not be on it. */
export const shiftElsewhere = z
  .object({ userId: uuid, startsAt: isoDateTime, endsAt: isoDateTime })
  .strict();
export type ShiftElsewhere = z.infer<typeof shiftElsewhere>;

export const weddingRoster = z
  .object({
    functions: z.array(dayFunction),
    /** In the order of the clock: the wedding's, or the reader's own. */
    shifts: z.array(shift),
    /** Who may be put on a shift; nobody for those who read their own. */
    people: z.array(dayPerson),
    elsewhere: z.array(shiftElsewhere),
    /** From how many hours of work in a day on the roster warns (configuration `wedding_day.roster`). */
    longestDayHours: z.number().int().positive(),
  })
  .strict();
export type WeddingRoster = z.infer<typeof weddingRoster>;

/** What is wrong with the times a shift is sent with, here for the server and the form alike. */
export function shiftTimesFault(startsAt: string, endsAt: string): string | undefined {
  const hours = (Date.parse(endsAt) - Date.parse(startsAt)) / HOUR_MS;
  if (hours <= 0) return "It ends before it starts";
  return hours > LONGEST_SHIFT ? "A shift is 24 hours at most" : undefined;
}

const shiftFields = z
  .object({
    userId: uuid,
    functionId: uuid.nullable(),
    role: onSiteRole,
    startsAt: isoDateTime,
    endsAt: isoDateTime,
    notes: optionalText(NOTES_MAX),
  })
  .strict();

export const shiftCreateRequest = shiftFields;
export type ShiftCreateRequest = z.infer<typeof shiftCreateRequest>;
export type ShiftCreateInput = z.input<typeof shiftCreateRequest>;
/** Only what changes. */
export const shiftUpdateRequest = shiftFields
  .partial()
  .strict()
  .refine((sent) => Object.keys(sent).length > 0, "Change something");
export type ShiftUpdateRequest = z.infer<typeof shiftUpdateRequest>;

/** Where a shift goes, whatever its mover saw of it: all of it that a phone without a signal keeps. */
export const shiftMoving = z.object({ status: shiftStatus }).strict();
export type ShiftMoving = z.infer<typeof shiftMoving>;

/** Say where a shift is. Who may say what is §7's, and that its times were sent is nobody's to say. */
export const shiftMoveRequest = shiftMoving.extend(dayChange).strict();
export type ShiftMoveRequest = z.infer<typeof shiftMoveRequest>;

/** How the roster warns (D-409). */
export const rosterPolicy = z.object({
  /** The most hours of work in one day before it says so. */
  longestDayHours: z.number().int().min(4).max(24).default(12),
});
export type RosterPolicy = z.infer<typeof rosterPolicy>;
