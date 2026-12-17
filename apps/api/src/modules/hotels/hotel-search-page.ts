import type { RankedHotel } from "./hotel-search.repository.js";

/** One page of a ranked search: the hotels to show, in order, and the cursor for the next. */
export interface RankedPage {
  readonly ids: string[];
  readonly nextCursor: string | null;
}

/**
 * Orders the matches the principal may see (`names`: the kept hotels' names) best first, a tie by name,
 * and cuts the page after the cursor. The cursor is the last hotel shown; one no longer in the order
 * (the view rebuilt between pages) ends the list rather than starting it again (D-224).
 *
 * @example
 * rankedPage(ranked, new Map([[id, "The Lake Palace"]]), undefined, 20); // { ids: [id], nextCursor: null }
 */
export function rankedPage(
  ranked: readonly RankedHotel[],
  names: ReadonlyMap<string, string>,
  cursor: string | undefined,
  limit: number,
): RankedPage {
  const nameOf = (id: string) => names.get(id) ?? "";
  const order = ranked
    .filter((hit) => names.has(hit.hotelId))
    .sort((a, b) => b.rank - a.rank || nameOf(a.hotelId).localeCompare(nameOf(b.hotelId)))
    .map((hit) => hit.hotelId);
  const start = cursor ? order.indexOf(cursor) + 1 : 0;
  if (cursor && start === 0) return { ids: [], nextCursor: null };
  const ids = order.slice(start, start + limit);
  const hasMore = start + limit < order.length;
  return { ids, nextCursor: hasMore ? (ids.at(-1) ?? null) : null };
}
