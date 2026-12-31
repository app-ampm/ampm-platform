import { errors } from "@ampm/core";
import { z } from "zod";

import { afterPlace, during, justAfter, type SortKey } from "./after-place.js";

/** A condition or an order of any table, as Prisma takes it. Its fields are those of the rows it is read with. */
type Said = Readonly<Record<string, unknown>>;
type Direction = "asc" | "desc";
/** For a column that may be empty: its rows without a value stand last. */
interface Nullable {
  readonly nulls?: "last";
}
type Stored = string | number | null;

/** What a list is sorted by: one column, or several joined by `thenBy`. */
export interface Order<Row> {
  readonly orderBy: readonly Said[];
  /** The place of a row: what it is sorted by, column after column. */
  readonly placeOf: (row: Row) => readonly Stored[];
  /** The rows with the same as a place and those after it, column by column. Throws for what never was a place. */
  readonly keysOf: (place: readonly unknown[]) => readonly SortKey<Said>[];
}

type Sorted<Field extends string, Value> = { readonly [Key in Field]: Value };

interface Kind<Value> {
  readonly stored: z.ZodType<Value>;
  readonly same: (value: Value) => unknown;
  readonly later: (value: Value) => unknown;
}

/** What is common to all columns: how they are said to Prisma, and what an empty one means. */
function column<Field extends string, Row, Value extends Stored>(
  field: Field,
  direction: Direction,
  { nulls }: Nullable,
  read: (row: Row) => Stored,
  { stored, same, later }: Kind<Value>,
): Order<Row> {
  const keyOf = (written: unknown): SortKey<Said> => {
    if (nulls && written === null) return { same: { [field]: null }, later: null };
    const value = stored.parse(written);
    const after = { [field]: later(value) };
    return {
      same: { [field]: same(value) },
      later: nulls ? { OR: [after, { [field]: null }] } : after,
    };
  };
  return {
    orderBy: [{ [field]: nulls ? { sort: direction, nulls } : direction }],
    placeOf: (row) => [read(row)],
    keysOf: ([written]) => [keyOf(written)],
  };
}

/** Up to the last day that PostgreSQL and JavaScript write the same way. */
const instant = z.number().int().min(-62_135_596_800_000).max(253_402_300_799_999);

/** Sorted by a moment: `created_at` and the like, kept to the microsecond and read to the millisecond. */
export function byMoment<Field extends string>(
  field: Field,
  direction: Direction,
  nullable: Nullable = {},
): Order<Sorted<Field, Date | null>> {
  return column(field, direction, nullable, (row) => row[field]?.getTime() ?? null, {
    stored: instant,
    same: (at) => during(new Date(at)),
    later: (at) => (direction === "asc" ? { gte: justAfter(new Date(at)) } : { lt: new Date(at) }),
  });
}

/** Sorted by a day, or by a time of day: a `@db.Date` or a `@db.Time`, which are read just as they are stored. */
export function byDay<Field extends string>(
  field: Field,
  direction: Direction,
  nullable: Nullable = {},
): Order<Sorted<Field, Date | null>> {
  return column(field, direction, nullable, (row) => row[field]?.getTime() ?? null, {
    stored: instant,
    same: (at) => new Date(at),
    later: (at) => ({ [direction === "asc" ? "gt" : "lt"]: new Date(at) }),
  });
}

/** As it is stored, spaces and all; but never with a null character, which PostgreSQL holds in no text. */
const text = z.string().refine((value) => !value.includes("\u0000"));

/** Sorted by a name, as the database's own alphabet has it. */
export const byText = <Field extends string>(field: Field): Order<Sorted<Field, string>> =>
  column(field, "asc", {}, (row) => row[field], {
    stored: text,
    same: (value) => value,
    later: (value) => ({ gt: value }),
  });

/** Sorted by a whole number, the smallest first and those without one last. */
export const byNumber = <Field extends string>(field: Field): Order<Sorted<Field, number | null>> =>
  column(field, "asc", { nulls: "last" }, (row) => row[field], {
    stored: z.int32(),
    same: (number) => number,
    later: (number) => ({ gt: number }),
  });

/** Sorted by one of a few words, `words` being all of them in the order the database declares them in. */
export function byWord<Field extends string, Word extends string>(
  field: Field,
  words: readonly Word[],
  direction: Direction,
): Order<Sorted<Field, Word>> {
  const ordered = direction === "asc" ? words : words.toReversed();
  return column(field, direction, {}, (row) => row[field], {
    stored: z.enum(words),
    same: (word) => word,
    later: (word) => ({ in: ordered.slice(ordered.indexOf(word) + 1) }),
  });
}

/** What tells two rows apart that are the same in everything else: every list ends on it. */
export const byId = (direction: Direction): Order<{ readonly id: string }> =>
  column("id", direction, {}, ({ id }) => id, {
    stored: z.uuid(),
    same: (id) => id,
    later: (id) => ({ [direction === "asc" ? "gt" : "lt"]: id }),
  });

/** Sorted by something of the record a row belongs to: `within("project", byDay("dateFrom", "desc"))`. */
export function within<Relation extends string, Row>(
  relation: Relation,
  { orderBy, placeOf, keysOf }: Order<Row>,
): Order<{ readonly [Key in Relation]: Row }> {
  return {
    orderBy: orderBy.map((said) => ({ [relation]: said })),
    placeOf: (row) => placeOf(row[relation]),
    keysOf: (place) =>
      keysOf(place).map(({ same, later }) => ({
        same: { [relation]: same },
        later: later && { [relation]: later },
      })),
  };
}

/**
 * Sorted by the first, and by the next where that is the same.
 *
 * @example
 * const BY_NAME = thenBy(byText("name"), byId("asc"));
 */
export function thenBy<First, Next>(first: Order<First>, next: Order<Next>): Order<First & Next> {
  const count = first.orderBy.length;
  return {
    orderBy: [...first.orderBy, ...next.orderBy],
    placeOf: (row) => [...first.placeOf(row), ...next.placeOf(row)],
    keysOf: (place) => [...first.keysOf(place.slice(0, count)), ...next.keysOf(place.slice(count))],
  };
}

/** The order most lists have: the ones made last on top. */
export const NEWEST_FIRST = thenBy(byMoment("createdAt", "desc"), byId("desc"));
export const OLDEST_FIRST = thenBy(byMoment("createdAt", "asc"), byId("asc"));

/** By name, the order of a catalogue. */
export const BY_NAME = thenBy(byText("name"), byId("asc"));

/** What one page asks the database for. */
export interface PageRead {
  /** The rows after the page before; everything on the first page. */
  readonly after: Said;
  readonly orderBy: Said[];
  readonly take: number;
}

const cursorOf = (place: readonly Stored[]): string =>
  Buffer.from(JSON.stringify(place)).toString("base64url");

/** The rows after the place a cursor holds; a 400 for a cursor this order never gave. */
function restOf<Row>({ orderBy, keysOf }: Order<Row>, cursor: string): Said {
  try {
    const place = z
      .array(z.unknown())
      .length(orderBy.length)
      .parse(JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")));
    return afterPlace(keysOf(place));
  } catch {
    throw errors.validation([{ path: "cursor", message: "That page cursor is not valid" }]);
  }
}

/**
 * One page of a list, going on after the place the page before ended at. The cursor holds the place itself, not the row
 * that stood there: Prisma's own cursor passes over a row once that one has left the list, or shows nothing more.
 *
 * @example
 * return readPage(NEWEST_FIRST, query, ({ after, ...page }) =>
 *   this.prisma.lead.findMany({ where: { AND: [where, after] }, ...page, select: LEAD }),
 * );
 */
export async function readPage<Key, Row extends Key>(
  order: Order<Key>,
  { limit, cursor }: { readonly limit: number; readonly cursor?: string | undefined },
  find: (page: PageRead) => Promise<Row[]>,
): Promise<{ rows: Row[]; nextCursor: string | null }> {
  // One more than the page holds says whether another page follows.
  const found = await find({
    after: cursor === undefined ? {} : restOf(order, cursor),
    orderBy: [...order.orderBy],
    take: limit + 1,
  });
  const rows = found.slice(0, limit);
  const last = found.length > limit ? rows.at(-1) : undefined;
  return { rows, nextCursor: last ? cursorOf(order.placeOf(last)) : null };
}
