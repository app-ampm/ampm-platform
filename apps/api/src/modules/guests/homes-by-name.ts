import { errors, type GuestAgeBand, type HomeWithoutTravel } from "@ampm/core";
import { z } from "zod";

import { fullName } from "./guest-name.js";

/** Somebody of a household, as a list of homes is read. */
export interface GuestOfHome {
  readonly guestId: string;
  readonly firstName: string;
  readonly lastName: string | null;
  readonly ageBand: GuestAgeBand;
  readonly householdId: string;
  readonly householdName: string;
}

/** A household with some of its people: those who have no room, or have not said how they come. */
export type NamedHome = HomeWithoutTravel;

const byName = new Intl.Collator("en", { sensitivity: "base", numeric: true });
type Place = readonly [name: string, id: string];
const placeOf = ({ household }: NamedHome): Place => [household.name, household.id];
const compare = (one: Place, other: Place): number =>
  byName.compare(one[0], other[0]) || (one[1] < other[1] ? -1 : one[1] > other[1] ? 1 : 0);

/**
 * People as the homes they belong to, by name, each home with what else `about` reads of it.
 *
 * @example
 * homesOf(rows, ({ needsRoom }) => ({ needsRoom })); // [{ household: { id, name: "Rao family" }, people: [...4], … }]
 */
export function homesOf<Row extends GuestOfHome, About extends object>(
  rows: readonly Row[],
  about: (row: Row) => About,
): (NamedHome & About)[] {
  const homes = new Map<string, NamedHome & About>();
  for (const row of rows) {
    const { householdId: id, householdName: name, guestId, ageBand } = row;
    const home = homes.get(id) ?? { household: { id, name }, people: [], ...about(row) };
    home.people.push({ guestId, name: fullName(row), ageBand });
    homes.set(id, home);
  }
  return [...homes.values()].sort((one, other) => compare(placeOf(one), placeOf(other)));
}

/** Every word is in the household's name or in that of one of these people. */
function namedLike(search: string): (home: NamedHome) => boolean {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  return ({ household, people }) => {
    const names = [household.name, ...people.map(({ name }) => name)].join(" ").toLowerCase();
    return words.every((word) => names.includes(word));
  };
}

const storedPlace = z.tuple([z.string(), z.string()]);

function readCursor(cursor: string): Place {
  try {
    return storedPlace.parse(JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")));
  } catch {
    throw errors.validation([{ path: "cursor", message: "That page cursor is not valid" }]);
  }
}

/**
 * One page of homes in order, of those whose name or people are like `search`. The next goes on after the last of this
 * one, even when that home is not on the list any more by then.
 */
export function pageOfHomes<Home extends NamedHome>(
  homes: readonly Home[],
  {
    search,
    cursor,
    limit,
  }: { readonly search?: string; readonly cursor?: string; readonly limit: number },
): { items: Home[]; nextCursor: string | null } {
  const found = search ? homes.filter(namedLike(search)) : homes;
  const from = cursor === undefined ? null : readCursor(cursor);
  const left = from ? found.filter((home) => compare(placeOf(home), from) > 0) : found;
  const items = left.slice(0, limit);
  const last = items.at(-1);
  const end = (home: Home) => Buffer.from(JSON.stringify(placeOf(home))).toString("base64url");
  return { items, nextCursor: last && left.length > limit ? end(last) : null };
}
