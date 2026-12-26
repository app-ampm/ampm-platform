import { z } from "zod";

import { isoDateTime, uuid } from "./common";
import { attendanceStatus, guest, guestSide } from "./guests";
import { dayChange, dayFunction } from "./wedding-day";

/*
 * Who came into a function (TW-50, board Team-FindGuest, D-422). It is kept apart from what guests answered: whoever is in
 * the room changes no reply, and no number a hotel was given.
 */

/** As many as go in or out with one press: a household, or a coach full. */
export const CHECKED_IN_AT_ONCE = 50;

/** Somebody who is in. */
export const guestInside = z
  .object({ guestId: uuid, at: isoDateTime, by: z.string().nullable() })
  .strict();
export type GuestInside = z.infer<typeof guestInside>;

/** One function's door: whom it expects, and who is in. */
export const functionCheckIns = z
  .object({
    function: dayFunction,
    /** Everybody who said that they come. */
    expected: z.array(uuid),
    /** In the order they came. */
    inside: z.array(guestInside),
  })
  .strict();
export type FunctionCheckIns = z.infer<typeof functionCheckIns>;

/** Every function that goes ahead, in the order of the wedding. */
export const weddingCheckIns = z.object({ functions: z.array(functionCheckIns) }).strict();
export type WeddingCheckIns = z.infer<typeof weddingCheckIns>;

/** A guest as the door knows them: never a number, an allergy or a note. */
export const checkInGuest = guest
  .pick({ id: true, salutation: true, firstName: true, lastName: true })
  .extend(guest.pick({ ageBand: true, age: true, dietaryPreference: true }).shape)
  .extend({
    /** What they said for each function they are asked to. */
    replies: z.array(z.object({ functionId: uuid, status: attendanceStatus }).strict()),
  })
  .strict();
export type CheckInGuest = z.infer<typeof checkInGuest>;

export const checkInHome = z
  .object({ id: uuid, name: z.string(), side: guestSide, guests: z.array(checkInGuest) })
  .strict();
export type CheckInHome = z.infer<typeof checkInHome>;

/** Everybody on the wedding's list, by household, by name. */
export const checkInList = z.object({ homes: z.array(checkInHome) }).strict();
export type CheckInList = z.infer<typeof checkInList>;

export const checkingIn = z
  .object({
    guestIds: z.array(uuid).min(1).max(CHECKED_IN_AT_ONCE),
    /** False takes it back. */
    isIn: z.boolean(),
  })
  .strict();
export type CheckingIn = z.infer<typeof checkingIn>;

export const checkInRequest = checkingIn.extend({ happenedAt: dayChange.happenedAt }).strict();
export type CheckInRequest = z.infer<typeof checkInRequest>;
