import type { FunctionCheckIns, WeddingCheckIns } from "./schemas/check-ins";
import type { PhoneChangeOf } from "./schemas/phone-changes";

/** How many are in, of those who said yes and beside them. */
export interface InsideCounts {
  readonly expected: number;
  /** Of those expected. */
  readonly inside: number;
  /** In as well, though they had not said yes. */
  readonly others: number;
}

/**
 * How full a function is by who came in, never by what they answered (D-422).
 *
 * @example
 * insideCounts(sangeet); // { expected: 236, inside: 181, others: 4 }
 */
export function insideCounts({
  expected,
  inside,
}: Pick<FunctionCheckIns, "expected" | "inside">): InsideCounts {
  const awaited = new Set(expected);
  const came = inside.filter(({ guestId }) => awaited.has(guestId)).length;
  return { expected: expected.length, inside: came, others: inside.length - came };
}

/** The same function with these guests in, or out again. Whoever is in already keeps the time they came at. */
function withInside(
  entry: FunctionCheckIns,
  { happenedAt, body: { guestIds, isIn } }: PhoneChangeOf<"guests_in">,
  by: string,
): FunctionCheckIns {
  const meant = new Set(guestIds);
  if (!isIn) {
    return { ...entry, inside: entry.inside.filter(({ guestId }) => !meant.has(guestId)) };
  }
  for (const { guestId } of entry.inside) meant.delete(guestId);
  const came = [...meant].map((guestId) => ({ guestId, at: happenedAt, by }));
  return { ...entry, inside: [...entry.inside, ...came] };
}

/** A wedding's check-ins with some guests in at one function, or not in after all, while a phone waits to send it. */
export const withGuestsIn = (
  checkIns: WeddingCheckIns,
  change: PhoneChangeOf<"guests_in">,
  by: string,
): WeddingCheckIns => ({
  functions: checkIns.functions.map((entry) =>
    entry.function.id === change.recordId ? withInside(entry, change, by) : entry,
  ),
});
