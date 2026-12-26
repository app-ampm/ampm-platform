import type { Car, JourneyChange, Ride, Rider } from "@ampm/core";

import { clockTime, isoDay } from "../../../db/stored-times.js";
import { toPlacedPerson } from "../../guests/who-comes.js";
import type { CarRow } from "./cars.repository.js";
import {
  isHere,
  isSameTime,
  journeyThatWay,
  type JourneyTime,
  type RideRow,
} from "./rides.repository.js";

/** What this reader sees of the cars, beyond what everybody who reads them does. */
export interface CarsReader {
  /** Whether a guest still comes (`answersInReach`). */
  readonly readsAnswers: boolean;
  /** The drivers' numbers are RESTRICTED-CONTACT: whoever plans the cars rings the drivers. */
  readonly ringsDrivers: boolean;
}

export const toCar = (row: CarRow, { ringsDrivers }: CarsReader): Car => ({
  id: row.id,
  name: row.name,
  seats: row.seatCapacity,
  registration: row.registrationNumber,
  driverName: row.driverName,
  driverPhone: ringsDrivers ? row.driverPhone : null,
});

/**
 * What became of somebody's journey since their car was planned for it (AC-11.3). Somebody put in a car who was on no
 * journey, and still is on none, is as they were.
 *
 * @example
 * changeOf({ plannedDate: friday, plannedTime: null }, { plannedDate: null, plannedTime: null }); // "off"
 */
export function changeOf(planned: JourneyTime, now: JourneyTime): JourneyChange | null {
  if (isSameTime(planned, now)) return null;
  return now.plannedDate === null ? "off" : "moved";
}

export const toRide = (row: RideRow, { readsAnswers }: CarsReader): Ride => ({
  id: row.id,
  carId: row.vehicleId,
  direction: row.direction,
  date: isoDay(row.transferDate),
  time: clockTime(row.transferTime),
  minutes: row.durationMinutes,
  notes: row.notes,
  people: row.passengers.map(({ guest, ...planned }): Rider => ({
    ...toPlacedPerson(guest, readsAnswers),
    change: isHere(guest, row.direction)
      ? null
      : changeOf(planned, journeyThatWay(guest, row.direction)),
  })),
});
