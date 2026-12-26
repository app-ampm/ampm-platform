import { z } from "zod";

import { uuid } from "./common";
import { travelDirection, travelMode } from "./travel";

/*
 * How a wedding's guests come and go home, as its own family reads it (CP-31, CP-32, Q7, D-391): how many come on which
 * day, how many are here, and the day, the time and the city of each household. No flight number, no car, no note and no
 * phone number is in any of it.
 */

const count = z.number().int();

const clientTravelDay = z
  .object({
    date: z.iso.date(),
    /** People, children too. */
    arriving: count,
    leaving: count,
  })
  .strict();
export type ClientTravelDay = z.infer<typeof clientTravelDay>;

export const clientTravelNumbers = z
  .object({
    /** Of those who come, how many have said how, and how many have not. */
    told: count,
    untold: count,
    /** Those who told and are here. */
    here: count,
    /** The days on which anybody comes or leaves, the soonest first. */
    days: z.array(clientTravelDay),
  })
  .strict();
export type ClientTravelNumbers = z.infer<typeof clientTravelNumbers>;

/** Null while AMPM has not shown the family its guests yet. */
export const clientTravel = z.object({ numbers: clientTravelNumbers.nullable() }).strict();
export type ClientTravel = z.infer<typeof clientTravel>;

/** Where a household stands on its way here. `nobody` of it comes, so nobody travels. */
export const clientTravelStanding = z.enum(["here", "told", "waiting", "nobody"]);
export type ClientTravelStanding = z.infer<typeof clientTravelStanding>;

export const clientHouseholdTravel = z
  .object({
    /** `waiting` while anybody of it who comes has not said how. */
    standing: clientTravelStanding,
    journeys: z.array(
      z
        .object({
          id: uuid,
          direction: travelDirection,
          mode: travelMode,
          /** Where they come from, or go to. */
          city: z.string().nullable(),
          /** When they are expected as it now stands; no time while nobody has said it. */
          date: z.iso.date(),
          time: z.string().nullable(),
          isHere: z.boolean(),
          /** Those of this household who are on it. */
          people: z.array(z.string()),
        })
        .strict(),
    ),
  })
  .strict();
export type ClientHouseholdTravel = z.infer<typeof clientHouseholdTravel>;
