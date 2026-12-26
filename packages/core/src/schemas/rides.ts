import { z } from "zod";

import { CLOCK_TIME } from "../clock-times";
import { optionalText, storableText, uuid } from "./common";
import { optionalPhone } from "./contact-fields";
import { roomPerson } from "./rooming";
import { travelDirection } from "./travel";

/*
 * The cars of a wedding and who rides in them (module K, TW-56, D-388). A car goes out on a ride: it meets some guests
 * where they land, or takes them there, and is away for so long. Its times are on the clock where the wedding is.
 */

const NAME_MAX = 40;
const SEATS_MOST = 60;
const NOTES_MAX = 300;
const RIDERS_MOST = 60;

/** As short as a car is away, and as long: a coach to an airport in another state and back. */
export const RIDE_MINUTES = { least: 15, most: 12 * 60 } as const;

export const car = z
  .object({
    id: uuid,
    /** What the team calls it: "Van 3". */
    name: z.string(),
    /** For guests: the driver's own is not one of them. */
    seats: z.number().int(),
    registration: z.string().nullable(),
    driverName: z.string().nullable(),
    /** Null as well for a reader who may not ring the drivers. */
    driverPhone: z.string().nullable(),
  })
  .strict();
export type Car = z.infer<typeof car>;

/**
 * What became of the journey somebody's car was planned for: `off`, they are on none any more; `moved`, it is on another
 * day or at another time. Null while the car is as it should be (AC-11.3).
 */
export const journeyChange = z.enum(["off", "moved"]);
export type JourneyChange = z.infer<typeof journeyChange>;

/** Somebody in a car, and whether they still come. */
export const rider = roomPerson.extend({ change: journeyChange.nullable() }).strict();
export type Rider = z.infer<typeof rider>;

export const ride = z
  .object({
    id: uuid,
    carId: uuid,
    /** `arrival` meets them, `departure` takes them there. */
    direction: travelDirection,
    /** The day and the time the car is there for them, and how long it is away. */
    date: z.iso.date(),
    time: z.string(),
    minutes: z.number().int(),
    notes: z.string().nullable(),
    people: z.array(rider),
  })
  .strict();
export type Ride = z.infer<typeof ride>;

/** Every car of a wedding by name, and every ride, the soonest first. */
export const weddingCars = z.object({ cars: z.array(car), rides: z.array(ride) }).strict();
export type WeddingCars = z.infer<typeof weddingCars>;

/** "rj 27  ab 1234" is "RJ 27 AB 1234". */
const registration = optionalText(20).transform(
  (plate) => plate && plate.replace(/\s+/g, " ").toUpperCase(),
);

export const carRequest = z
  .object({
    name: storableText().min(1, "Give it a name").max(NAME_MAX),
    seats: z.number().int().min(1, "At least one seat").max(SEATS_MOST, "That is a lot of seats"),
    registration,
    driverName: optionalText(80),
    driverPhone: optionalPhone("Enter the driver’s number in full"),
  })
  .strict();
export type CarRequest = z.infer<typeof carRequest>;
export type CarInput = z.input<typeof carRequest>;

/** Every ride of one day, for the drivers (D-389). */
export const driversSheetRequest = z.object({ date: z.iso.date() }).strict();
export type DriversSheetRequest = z.infer<typeof driversSheetRequest>;

/** A day's sheet as a PDF in base64. */
export const driversSheetFile = z
  .object({ fileName: z.string(), pdf: z.string(), rideCount: z.number().int() })
  .strict();
export type DriversSheetFile = z.infer<typeof driversSheetFile>;

/** A ride, whole: what is sent is how it then is, and whoever is on it was looked at again. */
export const rideRequest = z
  .object({
    carId: uuid,
    direction: travelDirection,
    date: z.iso.date(),
    time: z.string().regex(CLOCK_TIME, "Enter a time like 19:30"),
    minutes: z.number().int().min(RIDE_MINUTES.least).max(RIDE_MINUTES.most),
    notes: optionalText(NOTES_MAX),
    /** Whoever is in another car that way leaves it: a guest is met once. */
    guestIds: z
      .array(uuid)
      .min(1, "Say who goes")
      .max(RIDERS_MOST)
      .refine((ids) => new Set(ids).size === ids.length, "Name each guest once"),
  })
  .strict();
export type RideRequest = z.infer<typeof rideRequest>;
export type RideInput = z.input<typeof rideRequest>;
