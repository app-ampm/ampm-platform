import { z } from "zod";

import { uuid } from "./common";

/*
 * Where a wedding's guests sleep, as its own family reads it (CP-31, CP-32, Q7): how many rooms there are, how many of
 * them have somebody in them, and which kind of room a household has. A room is theirs to read once the hospitality
 * team has confirmed it. No room number, no price, no note and nothing a household asked for is in any of it.
 */

const count = z.number().int();

const clientRoomKind = z
  .object({
    hotel: z.string(),
    name: z.string(),
    /** How many the hotel holds on its fullest night; 0 for a kind that is only booked room by room. */
    held: count,
    given: count,
  })
  .strict();
export type ClientRoomKind = z.infer<typeof clientRoomKind>;

export const clientRoomNumbers = z
  .object({
    /** The most rooms the hotels hold on one night. */
    held: count,
    /** Those somebody has, or that are kept for somebody. */
    given: count,
    /** Everybody in them, children and infants too. */
    guests: count,
    children: count,
    /** Those who come and have none yet. */
    waiting: count,
    /** Those who come and sleep somewhere else. */
    elsewhere: count,
    kinds: z.array(clientRoomKind),
  })
  .strict();
export type ClientRoomNumbers = z.infer<typeof clientRoomNumbers>;

/** Null while AMPM has not shown the family its guests yet. */
export const clientRooms = z.object({ numbers: clientRoomNumbers.nullable() }).strict();
export type ClientRooms = z.infer<typeof clientRooms>;

/** Where a household sleeps. `nobody` of it comes, so nobody needs a room. */
export const clientHouseholdStanding = z.enum(["given", "waiting", "elsewhere", "nobody"]);
export type ClientHouseholdStanding = z.infer<typeof clientHouseholdStanding>;

export const clientHouseholdRooms = z
  .object({
    /** `waiting` while anybody of it who comes has no room yet. */
    standing: clientHouseholdStanding,
    rooms: z.array(
      z
        .object({
          id: uuid,
          hotel: z.string(),
          kind: z.string(),
          checkIn: z.iso.date(),
          /** The morning they leave. */
          checkOut: z.iso.date(),
          /** Those of this household who are in it. */
          people: z.array(z.string()),
        })
        .strict(),
    ),
  })
  .strict();
export type ClientHouseholdRooms = z.infer<typeof clientHouseholdRooms>;
