import { errors, type HomeWithoutRoom } from "@ampm/core";
import { z } from "zod";

import { fullName } from "../../guests/guest-name.js";
import type { RoomlessRow } from "./household-rooms.repository.js";

const byName = new Intl.Collator("en", { sensitivity: "base", numeric: true });
type Place = readonly [name: string, id: string];
const placeOf = ({ household }: HomeWithoutRoom): Place => [household.name, household.id];
const compare = (one: Place, other: Place): number =>
  byName.compare(one[0], other[0]) || (one[1] < other[1] ? -1 : one[1] > other[1] ? 1 : 0);

/**
 * People without a room as the homes they belong to, by name.
 *
 * @example
 * homesOf(rows); // [{ household: { id, name: "Rao family" }, people: [...4], needsRoom: "unknown", wishes: null }]
 */
export function homesOf(rows: readonly RoomlessRow[]): HomeWithoutRoom[] {
  const homes = new Map<string, HomeWithoutRoom>();
  for (const { householdId: id, householdName: name, needsRoom, wishes, ...guest } of rows) {
    const home = homes.get(id) ?? { household: { id, name }, people: [], needsRoom, wishes };
    const { guestId, ageBand } = guest;
    home.people.push({ guestId, name: fullName(guest), ageBand });
    homes.set(id, home);
  }
  return [...homes.values()].sort((one, other) => compare(placeOf(one), placeOf(other)));
}

/** Every word is in the household's name or in that of somebody without a room. */
export function namedLike(search: string): (home: HomeWithoutRoom) => boolean {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  return ({ household, people }) => {
    const names = [household.name, ...people.map(({ name }) => name)].join(" ").toLowerCase();
    return words.every((word) => names.includes(word));
  };
}

const storedPlace = z.tuple([z.string(), z.string()]);

/** Where a page ends, for the next to go on from, even when that home has a room by then. */
export const homeCursor = (last: HomeWithoutRoom): string =>
  Buffer.from(JSON.stringify(placeOf(last))).toString("base64url");

/** The homes after a cursor, of a list in order; all of them without one. */
export function homesAfterCursor(
  homes: readonly HomeWithoutRoom[],
  cursor?: string,
): HomeWithoutRoom[] {
  if (cursor === undefined) return [...homes];
  const last = readCursor(cursor);
  return homes.filter((home) => compare(placeOf(home), last) > 0);
}

function readCursor(cursor: string): Place {
  try {
    return storedPlace.parse(JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")));
  } catch {
    throw errors.validation([{ path: "cursor", message: "That page cursor is not valid" }]);
  }
}
