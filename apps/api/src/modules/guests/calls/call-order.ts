import { errors, type HomeCallReason } from "@ampm/core";
import { z } from "zod";

import type { WhyCall } from "./why-call.js";

/** What says where a home stands in the list of calls. */
export interface CallPlace extends WhyCall {
  readonly id: string;
  readonly name: string;
}

/** Those who named a day come first, and wrong numbers, which need another number before a call, last. */
const FIRST: Partial<Record<HomeCallReason, number>> = { asked_back: 0, wrong_number: 2 };
const byName = new Intl.Collator("en", { sensitivity: "base", numeric: true });

type Order = readonly [group: number, from: string, name: string, id: string];
const orderOf = ({ reason, from, name, id }: CallPlace): Order => [
  FIRST[reason] ?? 1,
  from,
  name,
  id,
];

const byText = (one: string, other: string): number => (one < other ? -1 : one > other ? 1 : 0);

const compare = (one: Order, other: Order): number =>
  one[0] - other[0] ||
  byText(one[1], other[1]) ||
  byName.compare(one[2], other[2]) ||
  byText(one[3], other[3]);

/** The list in the order it is called through: the longest wait first in each group, then by name. */
export const inCallOrder = <T extends CallPlace>(homes: readonly T[]): T[] =>
  [...homes].sort((one, other) => compare(orderOf(one), orderOf(other)));

const storedOrder = z.tuple([z.number(), z.string(), z.string(), z.string()]);

/** Where a page ends, for the next to go on from, even when that home has answered since. */
export const callCursor = (last: CallPlace): string =>
  Buffer.from(JSON.stringify(orderOf(last))).toString("base64url");

function readCursor(cursor: string): Order {
  try {
    return storedOrder.parse(JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")));
  } catch {
    throw errors.validation([{ path: "cursor", message: "That page cursor is not valid" }]);
  }
}

/**
 * The homes after a cursor, of a list in order; all of them without one.
 *
 * @example
 * const page = homesAfter(inCallOrder(homes), query.cursor).slice(0, query.limit);
 */
export function homesAfter<T extends CallPlace>(homes: readonly T[], cursor?: string): T[] {
  if (cursor === undefined) return [...homes];
  const last = readCursor(cursor);
  return homes.filter((home) => compare(orderOf(home), last) > 0);
}
