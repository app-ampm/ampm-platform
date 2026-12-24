import {
  booksQuery,
  indiaDate,
  indiaDay,
  isIsoDate,
  type BooksQuery,
  type BooksSummary,
} from "@ampm/core";

/* Which days AMPM's books are taken for (D-343), by India's calendar and its financial year. No React, no fetching. */

/** The financial year begins on 1 April. */
const FIRST_MONTH = 4;

export const BOOKS_SPANS = [
  { value: "this_month", label: "This month" },
  { value: "last_month", label: "Last month" },
  { value: "this_year", label: "This financial year" },
  { value: "last_year", label: "Last financial year" },
  { value: "other", label: "Other days" },
] as const;
export type BooksSpan = (typeof BOOKS_SPANS)[number]["value"];

const dayOf = (year: number, month: number, day = 1): string =>
  new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10);

/**
 * The days of a choice; one that has not ended yet runs until today.
 *
 * @example
 * daysOf("this_year", new Date("2026-12-24T06:00:00Z")); // { from: "2026-04-01", to: "2026-12-24" }
 */
export function daysOf(span: Exclude<BooksSpan, "other">, now: Date): BooksQuery {
  const today = indiaDate(now);
  const [year, month] = [today.getUTCFullYear(), today.getUTCMonth() + 1];
  const began = month < FIRST_MONTH ? year - 1 : year;
  switch (span) {
    case "this_month":
      return { from: dayOf(year, month), to: indiaDay(now) };
    case "last_month":
      // Day 0 of a month is the last one of the month before it.
      return { from: dayOf(year, month - 1), to: dayOf(year, month, 0) };
    case "this_year":
      return { from: dayOf(began, FIRST_MONTH), to: indiaDay(now) };
    case "last_year":
      return { from: dayOf(began - 1, FIRST_MONTH), to: dayOf(began, FIRST_MONTH, 0) };
  }
}

/** What is wrong with days somebody chose, under the field it is about; nothing when they are fine. */
export function daysFaults({ from, to }: BooksQuery): {
  readonly from?: string;
  readonly to?: string;
} {
  if (!isIsoDate(from)) return { from: "Choose a day" };
  if (!isIsoDate(to)) return { to: "Choose a day" };
  const refused = booksQuery.safeParse({ from, to }).error?.issues[0];
  return refused ? { to: refused.message } : {};
}

/** Whether anything at all was invoiced, paid or spent in the days. */
export const isEmpty = ({ sent, received, moneyIn, moneyOut, costs }: BooksSummary): boolean =>
  [sent, received, moneyIn, moneyOut, costs].every(({ count }) => count === 0);
