import {
  isTravelDay,
  travelDirection,
  type RsvpHousehold,
  type RsvpJourneyInput,
  type RsvpTravelInput,
  type TravelDirection,
} from "@ampm/core";

import { comersOf, peopleOf } from "./people";
import type { RsvpDraft, WayDraft } from "./rsvp-draft";

/* How a household comes, goes home and sleeps (GR-05): what is still asked of it, what it wrote, and what is wrong. */

type Asked = Pick<RsvpHousehold, "travel" | "rooms">;

/** What the wedding asks of its guests, for the words over it. */
export type TravelAsked = "both" | "travel" | "rooms";

export const askedOf = ({ travel, rooms }: Asked): TravelAsked =>
  travel === null ? "rooms" : rooms === null ? "travel" : "both";

/** What AMPM asks and has not been told, by them or by the team for them: once said, it is the team's to change. */
export interface StillAsked {
  readonly ways: readonly TravelDirection[];
  readonly room: boolean;
}

/**
 * What the page still asks of a household.
 *
 * @example
 * stillAsked({ travel: { arrival: [flight], departure: [] }, rooms: null }); // { ways: ["departure"], room: false }
 */
export const stillAsked = ({ travel, rooms }: Asked): StillAsked => ({
  ways: travelDirection.options.filter((way) => travel?.[way].length === 0),
  room: rooms !== null && rooms.needsRoom === "unknown" && rooms.kept.length === 0,
});

export const isAsked = ({ ways, room }: StillAsked): boolean => ways.length > 0 || room;

type Travelling = Asked & Pick<RsvpHousehold, "guests" | "functions" | "wedding">;

/** Whether the page is there at all: the wedding asks, and somebody of them comes. */
export const travels = (household: Travelling, draft: RsvpDraft): boolean =>
  (household.travel !== null || household.rooms !== null) &&
  comersOf(peopleOf(household, draft)).length > 0;

/** The ways they wrote something of, among those still asked. */
const written = (household: Asked, { travel }: RsvpDraft): readonly TravelDirection[] =>
  stillAsked(household).ways.filter((way) => travel[way].mode !== null);

export type WayError = "missing" | "far" | "leavesFirst";
export type TravelErrors = Readonly<Partial<Record<TravelDirection, WayError>>>;

/** The day the first of them arrives: as AMPM has it, or as they write it now. */
const arrivalDay = (known: Asked["travel"], { arrival }: RsvpDraft["travel"]): string =>
  known?.arrival.map(({ date }) => date).toSorted()[0] ?? (arrival.mode ? arrival.date : "");

function errorOf(
  way: TravelDirection,
  { travel }: RsvpDraft,
  household: Travelling,
): WayError | null {
  const { date } = travel[way];
  if (date === "") return "missing";
  if (!isTravelDay(date, way, household.wedding)) return "far";
  const isBefore = way === "departure" && date < arrivalDay(household.travel, travel);
  return isBefore ? "leavesFirst" : null;
}

/** What is wrong with the days they wrote; nothing where they wrote nothing, which they may. */
export function travelErrors(household: Travelling, draft: RsvpDraft): TravelErrors {
  if (!travels(household, draft)) return {};
  return Object.fromEntries(
    written(household, draft).flatMap((way) => {
      const error = errorOf(way, draft, household);
      return error === null ? [] : [[way, error]];
    }),
  );
}

const orNull = (text: string): string | null => text.trim() || null;

/** One way as it is sent, or null while nobody said how. */
export const journeyOf = ({ mode, number, date, time, needsPickup }: WayDraft) =>
  mode === null || date === ""
    ? null
    : ({
        mode,
        number: mode === "road" ? null : orNull(number),
        date,
        time: orNull(time),
        needsPickup: mode !== "road" && needsPickup,
      } satisfies RsvpJourneyInput);

/**
 * What of it goes to AMPM, with the reply or after it: only what is still asked. Null when there is nothing to say.
 *
 * @example
 * tell.mutate({ sessionToken, body: travelOf(household, draft) });
 */
export function travelOf(household: Travelling, draft: RsvpDraft): RsvpTravelInput | null {
  if (!travels(household, draft)) return null;
  const ways = written(household, draft);
  const { arrival, departure, needsRoom, wishes } = draft.travel;
  const isRoomSaid = stillAsked(household).room && needsRoom !== null;
  if (ways.length === 0 && !isRoomSaid) return null;
  return {
    arrival: ways.includes("arrival") ? journeyOf(arrival) : null,
    departure: ways.includes("departure") ? journeyOf(departure) : null,
    stay: isRoomSaid ? { needsRoom, wishes: needsRoom === "yes" ? orNull(wishes) : null } : null,
  };
}
