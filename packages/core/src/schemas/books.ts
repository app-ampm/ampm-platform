import { z } from "zod";

import { money } from "./common";

/*
 * AMPM's books over some days, for its accountant (architecture §10 "Accounting export", D-343): the invoices, the money
 * that moved and what was spent, as an Excel file, and what they come to before it is taken. RESTRICTED-FINANCE
 * throughout: Finance and the Super Admin alone.
 */

const day = z.iso.date();

/** The most days one file holds: a financial year, in a year that has the 29th of February. */
export const BOOKS_DAYS_MOST = 366;
/** The most rows one of its sheets holds. Books are never cut short: past this the file is refused (D-343). */
export const BOOKS_ROWS_MOST = 10_000;

const DAY_MS = 24 * 60 * 60 * 1000;
const daysIn = (from: string, to: string): number =>
  (Date.parse(to) - Date.parse(from)) / DAY_MS + 1;

/** The first and the last day, both among them, by India's calendar. */
export const booksQuery = z
  .object({ from: day, to: day })
  .strict()
  .refine(({ from, to }) => to >= from, {
    path: ["to"],
    message: "The last day is the first or later",
  })
  .refine(({ from, to }) => daysIn(from, to) <= BOOKS_DAYS_MOST, {
    path: ["to"],
    message: "Choose a year or less",
  });
export type BooksQuery = z.infer<typeof booksQuery>;

/** How many there are, and what they come to. */
const sum = z.object({ count: z.number().int().nonnegative(), amount: money }).strict();
export type BooksSum = z.infer<typeof sum>;

export const booksSummary = z
  .object({
    from: day,
    to: day,
    /** Invoices by their own day, less the cancelled ones: AMPM's to its clients, and hotels' and vendors' to AMPM. */
    sent: sum,
    received: sum,
    /** Money by the day it moved; what was given back to a client went out. */
    moneyIn: sum,
    moneyOut: sum,
    /** What was spent, by its day, and how much of it is on an invoice AMPM received and so is among those too. */
    costs: sum,
    invoicedCosts: sum,
  })
  .strict();
export type BooksSummary = z.infer<typeof booksSummary>;

/** The file itself, which any spreadsheet opens. */
export const booksFile = z
  .object({
    fileName: z.string(),
    /** An Excel workbook (.xlsx), as base64. */
    workbook: z.base64(),
    /** Its rows, over all of its sheets but the totals. */
    rowCount: z.number().int().nonnegative(),
  })
  .strict();
export type BooksFile = z.infer<typeof booksFile>;
