import type { Car, Ride, Rider, WeddingCars } from "@ampm/core";

import { ANIL, CARS, FIRST_DAY, RAOS, SUNITA } from "../travel/travel.test-utils";

/*
 * Test helpers for the cars of a wedding (D-389): two vans, one of which meets the Raos. Tests only; every name and every
 * number is made up.
 */

const id = (suffix: string): string => `018f0000-0000-7000-8000-00000090${suffix}`;

export const VAN_1: Car = {
  id: id("0001"),
  name: "Van 1",
  seats: 6,
  registration: "RJ 27 AB 1201",
  driverName: "Mahesh",
  driverPhone: "+919829011101",
};
export const VAN_2: Car = {
  ...VAN_1,
  id: id("0002"),
  name: "Van 2",
  seats: 12,
  registration: null,
  driverName: "Suresh",
  driverPhone: null,
};

export const riderFixture = (
  person: Pick<Rider, "guestId" | "name" | "ageBand" | "standing">,
  overrides: Partial<Rider> = {},
): Rider => ({ ...person, household: RAOS, change: null, ...overrides });

export const rideFixture = (overrides: Partial<Ride> = {}): Ride => ({
  id: id("0101"),
  carId: VAN_1.id,
  direction: "arrival",
  date: FIRST_DAY,
  time: "10:40",
  minutes: 120,
  notes: null,
  people: [riderFixture(ANIL), riderFixture(SUNITA)],
  ...overrides,
});

export const RAO_RIDE = rideFixture();

export const carsFixture = (overrides: Partial<WeddingCars> = {}): WeddingCars => ({
  cars: [VAN_1, VAN_2],
  rides: [RAO_RIDE],
  ...overrides,
});

export const RIDES = `${CARS}/rides`;
export const SHEET = `${CARS}/drivers-sheet`;
