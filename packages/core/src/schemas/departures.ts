import { z } from "zod";

import { arrivalRoom, arrivingHome } from "./arrivals";
import { isoDateTime, uuid } from "./common";
import { roomPerson } from "./rooming";

/*
 * The days the guests go home (module K, TW-55, D-424): who has left, who is still here, and who never came. A wedding is
 * closed once nobody of them is here any more (AC-15.1).
 */

/** As many as leave with one press: a household, or a coach full. */
export const LEFT_AT_ONCE = 50;

/** What somebody of the team says of a guest. */
export const departureOutcome = z.enum(["left", "never_came"]);
export type DepartureOutcome = z.infer<typeof departureOutcome>;

export const departureStanding = z.enum(["here", ...departureOutcome.options]);
export type DepartureStanding = z.infer<typeof departureStanding>;

export const leavingPerson = roomPerson
  .pick({ guestId: true, name: true, ageBand: true })
  .extend({
    standing: departureStanding,
    /** When they left; null while they are here, and for whoever never came. */
    at: isoDateTime.nullable(),
    /** Who said so; null when it is their room that says it. */
    by: z.string().nullable(),
  })
  .strict();
export type LeavingPerson = z.infer<typeof leavingPerson>;

/** A room they slept in, and when its key was given back. */
export const leavingRoom = arrivalRoom.extend({ keyBackAt: isoDateTime.nullable() }).strict();
export type LeavingRoom = z.infer<typeof leavingRoom>;

/** Those of one household who leave together. */
export const leavingHome = z
  .object({
    household: z.object({ id: uuid, name: z.string() }).strict(),
    /** The day they go home, else the last morning of their room. */
    date: z.iso.date(),
    /** What takes them home; null while nobody has said it. */
    journeyId: uuid.nullable(),
    people: z.array(leavingPerson),
    ring: arrivingHome.shape.ring,
    /** Null for a reader who may not see the rooms. */
    rooms: z.array(leavingRoom).nullable(),
  })
  .strict();
export type LeavingHome = z.infer<typeof leavingHome>;

/** Everybody who sleeps in one of the wedding's rooms or has a journey home, and still comes: the soonest first. */
export const weddingDepartures = z
  .object({
    /** From which day on somebody can have left. */
    from: z.iso.date(),
    homes: z.array(leavingHome),
  })
  .strict();
export type WeddingDepartures = z.infer<typeof weddingDepartures>;

export const departureRequest = z
  .object({
    guestIds: z.array(uuid).min(1).max(LEFT_AT_ONCE),
    /** Null takes back what was said. */
    outcome: departureOutcome.nullable(),
  })
  .strict();
export type DepartureRequest = z.infer<typeof departureRequest>;
