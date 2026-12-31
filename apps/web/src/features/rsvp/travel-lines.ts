import type { RsvpHousehold, RsvpKeptRoom, TravelDirection, TravelMode } from "@ampm/core";

import type { RsvpCopy } from "./rsvp-copy";
import type { RsvpDraft } from "./rsvp-draft";
import { listed, shortDate, shortDates } from "./rsvp-format";
import { journeyOf, stillAsked, travels } from "./travel";

/* The journey and the room in words, a part for each, as the check and the thank you list them (ARsvpReview, ARsvp3). */

export interface TravelLine {
  readonly key: string;
  /** Which part it is, where a page names them: "The way there". A room says so itself. */
  readonly part: string | null;
  readonly words: string;
  /** Under the words, a line for each: whose it is where not everybody is on it, the car, a wish. */
  readonly more: readonly string[];
}

interface Way {
  readonly mode: TravelMode;
  readonly number: string | null;
  readonly date: string;
  readonly time: string | null;
  readonly needsPickup: boolean;
  readonly people?: readonly string[] | undefined;
}

/** "6E 2131, lands 12 Feb, 13:05", and under it who is on it and the car they asked for. */
export function wayLine(
  direction: TravelDirection,
  { mode, number, date, time, needsPickup, people = [] }: Way,
  { travel, locale }: RsvpCopy,
): TravelLine {
  const said = { mode, number: number?.toUpperCase() ?? null, day: shortDate(date, locale), time };
  return {
    key: [direction, mode, number, date, time, ...people].join(),
    part: travel.ways[direction],
    words: travel.line[direction](said),
    more: [
      ...(people.length > 0 ? [listed(people, locale)] : []),
      ...(needsPickup && mode !== "road" ? [travel.car[direction][mode]] : []),
    ],
  };
}

/** "The Lake Pavilion, 12 to 15 Feb", with who is in it. */
export const roomLine = (
  { hotel, checkIn, checkOut, people }: RsvpKeptRoom,
  { locale }: RsvpCopy,
): TravelLine => ({
  key: [hotel, checkIn, checkOut, ...people].join(),
  part: null,
  words: `${hotel}, ${shortDates(checkIn, checkOut, locale)}`,
  more: people.length > 0 ? [listed(people, locale)] : [],
});

/** What was asked for a room, here or before: once it is sent, that they will see it here once it is kept. */
function roomLines(
  { rooms }: Pick<RsvpHousehold, "rooms">,
  { needsRoom, wishes }: RsvpDraft["travel"],
  copy: RsvpCopy,
): readonly TravelLine[] {
  if (rooms === null) return [];
  if (rooms.kept.length > 0) return rooms.kept.map((room) => roomLine(room, copy));
  const isKnown = rooms.needsRoom !== "unknown";
  const needs = rooms.needsRoom === "unknown" ? needsRoom : rooms.needsRoom;
  if (needs === null) return [];
  const wish = wishes.trim();
  const more = needs === "no" ? [] : isKnown ? [copy.rooms.soon] : wish === "" ? [] : [wish];
  return [{ key: "room", part: null, words: copy.rooms.said[needs], more }];
}

/**
 * Everything that is said of the journey and the room, by them here or before, a part for each.
 *
 * @example
 * travelLines(household, draft, copy).map(({ words }) => words); // ["6E 2131, lands 12 Feb, 13:05", …]
 */
export function travelLines(
  household: RsvpHousehold,
  draft: RsvpDraft,
  copy: RsvpCopy,
): readonly TravelLine[] {
  if (!travels(household, draft)) return [];
  const { ways } = stillAsked(household);
  const all = (["arrival", "departure"] as const).flatMap((way) => {
    const known = household.travel?.[way] ?? [];
    const own = ways.includes(way) ? journeyOf(draft.travel[way]) : null;
    return [...known, ...(own ? [own] : [])].map((one) => wayLine(way, one, copy));
  });
  return [...all, ...roomLines(household, draft.travel, copy)];
}
