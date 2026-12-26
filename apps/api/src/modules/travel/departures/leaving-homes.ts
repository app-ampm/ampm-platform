import { departureOf, type LeavingHome, type LeavingPerson } from "@ampm/core";

import { isoDay } from "../../../db/stored-times.js";
import { toPlacedPerson, type PlacedGuest } from "../../guests/who-comes.js";
import type { RoomRow } from "../../rooms/board/rooming.repository.js";
import type { JourneyRow } from "../travel.repository.js";
import type { SaidRow } from "./departures.repository.js";

/* Who goes home when, put together from their rooms, their journeys and what was said of them (D-424). Pure. */

/** What AMPM knows of a wedding's guests, each with every answer they gave. */
export interface KnownLeaving {
  readonly rooms: readonly RoomRow[];
  /** Those home. */
  readonly journeys: readonly JourneyRow[];
  readonly said: readonly SaidRow[];
}

/** Those of one household who leave together, with their rooms as they are kept. */
export interface LeavingParty extends Pick<
  LeavingHome,
  "household" | "date" | "journeyId" | "people"
> {
  readonly rooms: readonly RoomRow[];
}

/** One guest, with all that says when they leave. */
interface Leaver {
  readonly guest: PlacedGuest;
  readonly rooms: readonly RoomRow[];
  readonly journey: JourneyRow | null;
  readonly said: SaidRow | null;
}

/** Everybody in a room or on a journey home, those in a room first. */
function leaversOf({ rooms, journeys, said }: KnownLeaving): readonly Leaver[] {
  const guests = new Map<string, PlacedGuest>();
  for (const { guest } of rooms.flatMap(({ occupants }) => occupants)) guests.set(guest.id, guest);
  for (const { guest } of journeys.flatMap(({ travellers }) => travellers)) {
    guests.set(guest.id, guest);
  }
  return [...guests.values()].map((guest) => ({
    guest,
    rooms: rooms.filter(({ occupants }) => occupants.some((one) => one.guest.id === guest.id)),
    journey:
      journeys.find(({ travellers }) => travellers.some((one) => one.guest.id === guest.id)) ??
      null,
    said: said.find(({ guestId }) => guestId === guest.id) ?? null,
  }));
}

/** Whether they are to be seen off: they still come, or they were here whatever they answered. */
function isExpected({ guest, rooms, said }: Leaver): boolean {
  const { standing } = toPlacedPerson(guest, true);
  if (standing === "gone") return false;
  return standing !== "not_coming" || said !== null || rooms.some((room) => room.checkedInAt);
}

/** The day they go home; the last morning of their rooms while nobody has said it. */
function dayOf({ rooms, journey }: Leaver): string {
  if (journey) return isoDay(journey.travelDate);
  const mornings = rooms.map(({ checkOutDate }) => isoDay(checkOutDate)).sort();
  return mornings.at(-1) ?? "";
}

function toPerson({ guest, rooms, journey, said }: Leaver, today: string): LeavingPerson {
  const { guestId, name, ageBand } = toPlacedPerson(guest, true);
  const known = {
    said: said && {
      outcome: said.outcome,
      at: said.notedAt.toISOString(),
      by: said.noter.name,
    },
    keysBackAt: rooms.map(({ checkedOutAt }) => checkedOutAt?.toISOString() ?? null),
    homewardOn: journey && isoDay(journey.travelDate),
  };
  return { guestId, name, ageBand, ...departureOf(known, today) };
}

/** Later than any time there is, for those who have not said theirs. */
const LAST = Number.POSITIVE_INFINITY;

/** Those who leave, each household by what takes it home and on which day: the soonest first, then by name. */
export function leavingParties(known: KnownLeaving, today: string): readonly LeavingParty[] {
  const parties = new Map<string, LeavingParty>();
  for (const leaver of leaversOf(known).filter(isExpected)) {
    const { household } = leaver.guest;
    const [date, journeyId] = [dayOf(leaver), leaver.journey?.id ?? null];
    const key = journeyId ?? `${household.id} ${date}`;
    const party = parties.get(key) ?? { household, date, journeyId, people: [], rooms: [] };
    parties.set(key, {
      ...party,
      people: [...party.people, toPerson(leaver, today)],
      rooms: [...new Set([...party.rooms, ...leaver.rooms])],
    });
  }
  const times = new Map(known.journeys.map(({ id, travelTime }) => [id, travelTime?.getTime()]));
  const timeOf = ({ journeyId }: LeavingParty): number => times.get(journeyId ?? "") ?? LAST;
  return [...parties.values()].sort(
    (one, other) =>
      one.date.localeCompare(other.date) ||
      Math.sign(timeOf(one) - timeOf(other)) ||
      one.household.name.localeCompare(other.household.name, "en"),
  );
}
