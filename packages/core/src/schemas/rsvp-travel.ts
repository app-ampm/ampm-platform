import { z } from "zod";

import { addDays } from "../calendar";
import { optionalText } from "./common";
import { journeyFields, travelMode, type TravelDirection } from "./travel";
import { householdStay, roomNeed } from "./rooming";

/*
 * What a household says of how it comes, goes home and sleeps, and what its page shows of that (GR-05, D-387). It is
 * asked only where the wedding asks for it, never has to be answered, and can follow after the reply: flights are often
 * booked later. Said once, it is the RSVP team's to change, like the rest of a reply (AC-10.13).
 */

/** How early somebody may say they arrive, and how late they leave: a wrong month is a slip, not a plan. */
export const RSVP_TRAVEL_DAYS_AROUND = 30;

interface Days {
  readonly dateFrom: string;
  readonly dateTo: string;
}

/**
 * The days a guest may arrive on, or go home on.
 *
 * @example
 * travelDaysOf("arrival", { dateFrom: "2027-02-12", dateTo: "2027-02-14" }); // { first: "2027-01-13", last: "2027-02-14" }
 */
export const travelDaysOf = (
  direction: TravelDirection,
  { dateFrom, dateTo }: Days,
): { readonly first: string; readonly last: string } =>
  direction === "arrival"
    ? { first: addDays(dateFrom, -RSVP_TRAVEL_DAYS_AROUND), last: dateTo }
    : { first: dateFrom, last: addDays(dateTo, RSVP_TRAVEL_DAYS_AROUND) };

export const isTravelDay = (date: string, direction: TravelDirection, wedding: Days): boolean => {
  const { first, last } = travelDaysOf(direction, wedding);
  return date >= first && date <= last;
};

/** One way, for everybody of them who comes. Whoever drives has no number, and needs nobody to meet them. */
export const rsvpJourney = journeyFields
  .pick({ mode: true, number: true, date: true, time: true, needsPickup: true })
  .strict()
  .transform((sent) =>
    sent.mode === "road" ? { ...sent, number: null, needsPickup: false } : sent,
  );
export type RsvpJourney = z.output<typeof rsvpJourney>;
export type RsvpJourneyInput = z.input<typeof rsvpJourney>;

export const RSVP_WISHES_MAX = 500;

/** Whether they need a room, and what they wish for: who shares, the ground floor. */
export const rsvpStay = z
  .object({
    needsRoom: roomNeed.exclude(["unknown"]),
    wishes: optionalText(RSVP_WISHES_MAX).default(null),
  })
  .strict();
export type RsvpStay = z.output<typeof rsvpStay>;

/** What is wrong with it, in words a guest can act on. */
export const RSVP_TRAVEL_ERRORS: Readonly<Record<"day" | "leavesFirst" | "nothing", string>> = {
  day: "Choose a day near the wedding",
  leavesFirst: "This is before the day you arrive",
  nothing: "Tell us how you travel, or whether you need a room",
};

const travelFields = z
  .object({
    arrival: rsvpJourney.nullable().default(null),
    departure: rsvpJourney.nullable().default(null),
    stay: rsvpStay.nullable().default(null),
  })
  .strict()
  .refine(({ arrival, departure }) => !arrival || !departure || departure.date >= arrival.date, {
    path: ["departure", "date"],
    message: RSVP_TRAVEL_ERRORS.leavesFirst,
  });

/** What of it goes with the reply: nothing of it has to be said. */
export const rsvpTravel = travelFields;
export type RsvpTravel = z.output<typeof rsvpTravel>;
export type RsvpTravelInput = z.input<typeof rsvpTravel>;

/** `POST /rsvp/travel`: the same after the reply, through the same link. */
export const rsvpTravelRequest = travelFields.refine(
  ({ arrival, departure, stay }) => Boolean(arrival ?? departure ?? stay),
  RSVP_TRAVEL_ERRORS.nothing,
);
export type RsvpTravelRequest = z.output<typeof rsvpTravelRequest>;
export type RsvpTravelRequestInput = z.input<typeof rsvpTravelRequest>;

/** A journey AMPM has of them, by their own word or the team's: without the team's notes. */
export const rsvpKnownJourney = z
  .object({
    mode: travelMode,
    number: z.string().nullable(),
    date: z.iso.date(),
    time: z.string().nullable(),
    needsPickup: z.boolean(),
    /** The first names of those on it. */
    people: z.array(z.string()),
  })
  .strict();
export type RsvpKnownJourney = z.infer<typeof rsvpKnownJourney>;

/** A room the hospitality team has confirmed, with those of this household who are in it, and nobody else's name. */
export const rsvpKeptRoom = z
  .object({
    hotel: z.string(),
    checkIn: z.iso.date(),
    checkOut: z.iso.date(),
    people: z.array(z.string()),
  })
  .strict();
export type RsvpKeptRoom = z.infer<typeof rsvpKeptRoom>;

/** What AMPM has of a household's journeys; null where the wedding does not ask. */
export const rsvpKnownTravel = z
  .object({ arrival: z.array(rsvpKnownJourney), departure: z.array(rsvpKnownJourney) })
  .strict();
export type RsvpKnownTravel = z.infer<typeof rsvpKnownTravel>;

/** What AMPM has of where it sleeps; null where the wedding does not ask. What they wished for is not sent back. */
export const rsvpKnownRooms = z
  .object({ needsRoom: householdStay.shape.needsRoom, kept: z.array(rsvpKeptRoom) })
  .strict();
export type RsvpKnownRooms = z.infer<typeof rsvpKnownRooms>;
