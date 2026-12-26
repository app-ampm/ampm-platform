import type { Journey, JourneyUpdateRequest, Traveller } from "@ampm/core";

import { clockTime, isoDay, storedDay, storedTime } from "../../db/stored-times.js";
import { toPlacedPerson, type PlacedGuest } from "../guests/who-comes.js";
import type { JourneyData, JourneyRow } from "./travel.repository.js";

/** A journey as a request says it, whole, without who is on it. */
export type JourneySent = Required<Omit<JourneyUpdateRequest, "guestIds">>;

/** A row as it was sent, for a change to be laid over it. */
export const journeyAsSent = (row: JourneyRow): JourneySent => ({
  mode: row.mode,
  number: row.number,
  from: row.fromPlace,
  to: row.toPlace,
  date: isoDay(row.travelDate),
  time: row.travelTime && clockTime(row.travelTime),
  needsPickup: row.needsPickup,
  notes: row.notes,
});

export const journeyToStore = ({ from, to, date, time, ...rest }: JourneySent): JourneyData => ({
  ...rest,
  fromPlace: from,
  toPlace: to,
  travelDate: storedDay(date),
  travelTime: time === null ? null : storedTime(time),
});

export function toTraveller(guest: PlacedGuest, readsAnswers: boolean): Traveller {
  const { household: _theirs, ...person } = toPlacedPerson(guest, readsAnswers);
  return person;
}

export const toJourney = (row: JourneyRow, readsAnswers: boolean): Journey => ({
  id: row.id,
  household: row.household,
  direction: row.direction,
  ...journeyAsSent(row),
  lateBy: row.lateMinutes,
  arrivedAt: row.arrivedAt?.toISOString() ?? null,
  status: row.status,
  people: row.travellers.map(({ guest }) => toTraveller(guest, readsAnswers)),
});
