import { z } from "zod";

import { CLOCK_TIME } from "../clock-times";
import { uuid } from "./common";

/*
 * The day the guests come (module K, TW-56, board Team-Arrivals, D-390): who is here, which flight is late, and what
 * whoever meets them needs beside the journey itself.
 */

/** They are here, or that was pressed by mistake. */
export const journeyArrivedRequest = z.object({ isHere: z.boolean() }).strict();
export type JourneyArrivedRequest = z.infer<typeof journeyArrivedRequest>;

/** When a flight or a train is expected now; null when it is on time after all. */
export const journeyLateRequest = z
  .object({ time: z.string().regex(CLOCK_TIME, "Enter a time like 19:30").nullable() })
  .strict();
export type JourneyLateRequest = z.infer<typeof journeyLateRequest>;

export const arrivalsQuery = z.object({ date: z.iso.date() }).strict();
export type ArrivalsQuery = z.infer<typeof arrivalsQuery>;

/** A room they sleep in. */
export const arrivalRoom = z
  .object({
    hotel: z.string(),
    kind: z.string(),
    /** The hotel's own number, which it often gives only days before. */
    number: z.string().nullable(),
    isConfirmed: z.boolean(),
  })
  .strict();
export type ArrivalRoom = z.infer<typeof arrivalRoom>;

/** Whom to ring of those on a journey, and where they sleep. */
export const arrivingHome = z
  .object({
    journeyId: uuid,
    /** The first of them with a number, else their household's; null for a reader who may not see the guests. */
    ring: z.object({ name: z.string(), phone: z.string() }).strict().nullable(),
    /** Null for a reader who may not see the rooms. */
    rooms: z.array(arrivalRoom).nullable(),
  })
  .strict();
export type ArrivingHome = z.infer<typeof arrivingHome>;

/** One day's, for every journey that comes on it. */
export const arrivalsDay = z.object({ date: z.iso.date(), homes: z.array(arrivingHome) }).strict();
export type ArrivalsDay = z.infer<typeof arrivalsDay>;
