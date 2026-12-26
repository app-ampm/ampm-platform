import { z } from "zod";

import { CLOCK_TIME } from "../clock-times";
import { cursorQuery, optionalText, page, storableText, uuid } from "./common";
import { roomPerson } from "./rooming";

/*
 * How a wedding's guests travel (module K, TW-56, D-386): who comes and leaves when, and by what. A journey is one
 * household's, for whoever of it goes together: a flight, a train or a drive on one day. Its times are on the clock
 * where the wedding is, like those of a function.
 */

export const travelDirection = z.enum(["arrival", "departure"]);
export type TravelDirection = z.infer<typeof travelDirection>;

export const travelMode = z.enum(["flight", "train", "road"]);
export type TravelMode = z.infer<typeof travelMode>;

/** One that is called off is `cancelled` and stays for the record. */
export const travelStatus = z.enum(["planned", "cancelled"]);
export type TravelStatus = z.infer<typeof travelStatus>;

const NUMBER_MAX = 20;
const PLACE_MAX = 80;
const NOTES_MAX = 500;
const TRAVELLERS_MOST = 50;

const household = z.object({ id: uuid, name: z.string() }).strict();

/** One of those on a journey, and whether they still come. */
export const traveller = roomPerson.omit({ household: true }).strict();
export type Traveller = z.infer<typeof traveller>;

export const journey = z
  .object({
    id: uuid,
    household,
    direction: travelDirection,
    mode: travelMode,
    /** The flight's or the train's: "6E 2131". */
    number: z.string().nullable(),
    from: z.string().nullable(),
    to: z.string().nullable(),
    /** The day they land or leave, and when; no time while nobody has said it. */
    date: z.iso.date(),
    time: z.string().nullable(),
    /** How many minutes later it is than that, or earlier, below nothing; null while it is on time (D-390). */
    lateBy: z.number().int().nullable(),
    /** When somebody of the team saw them here; null until then. */
    arrivedAt: z.iso.datetime().nullable(),
    /** They want one of the wedding's cars to meet them, or to take them. */
    needsPickup: z.boolean(),
    notes: z.string().nullable(),
    status: travelStatus,
    people: z.array(traveller),
  })
  .strict();
export type Journey = z.infer<typeof journey>;

/** Every journey of a wedding that stands, the soonest first. */
export const weddingTravel = z
  .object({
    journeys: z.array(journey),
    /** How many of those who come have not said how; null for a reader who may not see what guests answered. */
    missing: z
      .object({ arrival: z.number().int(), departure: z.number().int() })
      .strict()
      .nullable(),
  })
  .strict();
export type WeddingTravel = z.infer<typeof weddingTravel>;

/** Every journey a change touched, as it then stands: one that nobody is on any more is `cancelled`. */
export const journeysChanged = z.object({ journeys: z.array(journey) }).strict();
export type JourneysChanged = z.infer<typeof journeysChanged>;

/** "6e  2131" is "6E 2131". */
const travelNumber = optionalText(NUMBER_MAX).transform(
  (number) => number && number.replace(/\s+/g, " ").toUpperCase(),
);

/** What a journey is made of; a guest says some of it (`rsvp-travel.ts`). */
export const journeyFields = z
  .object({
    mode: travelMode,
    number: travelNumber,
    from: optionalText(PLACE_MAX),
    to: optionalText(PLACE_MAX),
    date: z.iso.date(),
    time: z.string().regex(CLOCK_TIME, "Enter a time like 19:30").nullable(),
    needsPickup: z.boolean(),
    notes: optionalText(NOTES_MAX),
    /** Everybody who is then on it. Whoever is on another one that way leaves it: a guest arrives once. */
    guestIds: z
      .array(uuid)
      .min(1, "Say who travels")
      .max(TRAVELLERS_MOST)
      .refine((ids) => new Set(ids).size === ids.length, "Name each guest once"),
  })
  .strict();

export const journeyAddRequest = journeyFields
  .extend({ householdId: uuid, direction: travelDirection })
  .strict();
export type JourneyAddRequest = z.infer<typeof journeyAddRequest>;
export type JourneyAddInput = z.input<typeof journeyAddRequest>;

/** Only what changes. */
export const journeyUpdateRequest = journeyFields
  .partial()
  .strict()
  .refine((sent) => Object.keys(sent).length > 0, "Change something");
export type JourneyUpdateRequest = z.infer<typeof journeyUpdateRequest>;
export type JourneyUpdateInput = z.input<typeof journeyUpdateRequest>;

/** One household: everybody of it, the journeys they are on, and the wedding's days, which most travel around. */
export const householdTravel = z
  .object({
    wedding: z.object({ dateFrom: z.iso.date(), dateTo: z.iso.date() }).strict(),
    people: z.array(traveller),
    journeys: z.array(journey),
  })
  .strict();
export type HouseholdTravel = z.infer<typeof householdTravel>;

/** A household with somebody who comes and has not said how, with those of it. */
export const homeWithoutTravel = z
  .object({
    household,
    people: z.array(roomPerson.pick({ guestId: true, name: true, ageBand: true }).strict()),
  })
  .strict();
export type HomeWithoutTravel = z.infer<typeof homeWithoutTravel>;

export const homesWithoutTravelQuery = cursorQuery
  .extend({
    direction: travelDirection.default("arrival"),
    search: storableText().min(1).max(100).optional(),
  })
  .strict();
export type HomesWithoutTravelQuery = z.infer<typeof homesWithoutTravelQuery>;
export type HomesWithoutTravelInput = z.input<typeof homesWithoutTravelQuery>;

export const homesWithoutTravelPage = page(homeWithoutTravel).strict();
export type HomesWithoutTravelPage = z.infer<typeof homesWithoutTravelPage>;
