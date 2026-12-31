import type { RsvpHousehold, RsvpKeptRoom, TravelDirection, TravelMode } from "@ampm/core";
import type { SiteIconName } from "@ampm/web-forms";

import type { RsvpCopy } from "./rsvp-copy";
import type { RsvpDraft } from "./rsvp-draft";
import { shortDate, shortDates } from "./rsvp-format";
import { journeyOf, stillAsked, travels } from "./travel";

/* The journey and the room in words, a line for each, as the check and the thank you list them (Rsvp-6-Review). */

export const MODE_ICON = {
  flight: "plane",
  train: "train",
  road: "car",
} as const satisfies Record<TravelMode, SiteIconName>;

export interface TravelLine {
  readonly key: string;
  readonly icon: SiteIconName;
  readonly words: string;
  /** Whose it is, where not everybody is on it. */
  readonly people: readonly string[];
}

interface Way {
  readonly mode: TravelMode;
  readonly number: string | null;
  readonly date: string;
  readonly time: string | null;
  readonly needsPickup: boolean;
  readonly people?: readonly string[] | undefined;
}

/** "6E 2131, lands 12 Feb, 13:05", and under it the car they asked for. */
export function wayLines(
  direction: TravelDirection,
  { mode, number, date, time, needsPickup, people = [] }: Way,
  { travel, locale }: RsvpCopy,
): readonly TravelLine[] {
  const said = { mode, number: number?.toUpperCase() ?? null, day: shortDate(date, locale), time };
  const key = [direction, mode, number, date, time, ...people].join();
  return [
    { key, icon: MODE_ICON[mode], words: travel.line[direction](said), people },
    ...(needsPickup && mode !== "road"
      ? [
          {
            key: `${key} car`,
            icon: "bus" as const,
            words: travel.car[direction][mode],
            people: [],
          },
        ]
      : []),
  ];
}

/** "The Lake Pavilion, 12 to 15 Feb", with who is in it. */
export const roomLine = (
  { hotel, checkIn, checkOut, people }: RsvpKeptRoom,
  { locale }: RsvpCopy,
): TravelLine => ({
  key: [hotel, checkIn, checkOut, ...people].join(),
  icon: "bed",
  words: `${hotel}, ${shortDates(checkIn, checkOut, locale)}`,
  people,
});

function roomLines(
  { rooms }: Pick<RsvpHousehold, "rooms">,
  said: RsvpDraft["travel"]["needsRoom"],
  copy: RsvpCopy,
): readonly TravelLine[] {
  if (rooms === null) return [];
  if (rooms.kept.length > 0) return rooms.kept.map((room) => roomLine(room, copy));
  const needs = rooms.needsRoom === "unknown" ? said : rooms.needsRoom;
  if (needs === null) return [];
  return [{ key: "room", icon: "bed", words: copy.rooms.said[needs], people: [] }];
}

/**
 * Everything that is said of the journey and the room, by them here or before, one line for each.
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
    return [...known, ...(own ? [own] : [])].flatMap((one) => wayLines(way, one, copy));
  });
  return [...all, ...roomLines(household, draft.travel.needsRoom, copy)];
}
