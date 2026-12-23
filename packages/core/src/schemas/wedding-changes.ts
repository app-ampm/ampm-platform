import { z } from "zod";

import { isoDateTime, money, uuid } from "./common";
import type { WeddingChangeKind } from "./large-changes";
import { taskStatus } from "./tasks";

/*
 * Contracts for a wedding's large changes (AC-25.2, AC-29.2, D-327): what changed, as it stood before and as it
 * stands now, and the people looking again at what they do for the wedding. The team reads them; a family never
 * does. What changed is kept with the names it had that day, so a record since renamed still reads as it was.
 */

const isoDate = z.iso.date();
const named = z.object({ id: uuid, name: z.string() });
const days = z.object({ dateFrom: isoDate, dateTo: isoDate });
const titled = z.object({ id: uuid, title: z.string() });

/** What changed. Everything about money is read only by those who read the whole budget. */
export const weddingChangeFacts = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("wedding_dates"), before: days, after: days }),
  z.object({
    kind: z.literal("main_hotel"),
    before: named.nullable(),
    after: named.nullable(),
  }),
  z.object({
    kind: z.literal("function_date"),
    function: named,
    before: isoDate,
    after: isoDate,
  }),
  /** Where a function is held, by the names of its places; null while it has none. */
  z.object({
    kind: z.literal("function_venue"),
    function: named,
    before: named.nullable(),
    after: named.nullable(),
  }),
  z.object({ kind: z.literal("budget_line"), line: titled, before: money, after: money }),
  /** Several smaller changes that together move the whole budget. */
  z.object({ kind: z.literal("budget_total"), before: money, after: money }),
  /** A change the family asked for and AMPM said yes to; `amount` is below zero when it saves money. */
  z.object({
    kind: z.literal("client_request"),
    request: titled.extend({ number: z.number().int().positive() }),
    line: titled,
    amount: money,
  }),
]);
export type WeddingChangeFacts = z.infer<typeof weddingChangeFacts>;

/** The kinds that say what a wedding costs its family. */
export const MONEY_CHANGES: ReadonlySet<WeddingChangeKind> = new Set([
  "budget_line",
  "budget_total",
  "client_request",
]);

/** One person looking again: their task, and whether they are done. */
export const changeReview = z.object({
  taskId: uuid,
  person: named,
  status: taskStatus,
  isYours: z.boolean(),
});
export type ChangeReview = z.infer<typeof changeReview>;

/** One large change that somebody has still to look at. */
export const weddingChange = z.object({
  id: uuid,
  what: weddingChangeFacts,
  changedAt: isoDateTime,
  /** Who made it: someone of the team, or one of the family who said yes to an amount. */
  changedBy: named,
  /** How many were asked to look again, and how many still have to. */
  asked: z.number().int().nonnegative(),
  waiting: z.number().int().nonnegative(),
  /** Those of them whose tasks the reader may open, who still have to look first. */
  reviews: z.array(changeReview),
});
export type WeddingChange = z.infer<typeof weddingChange>;

/** The changes of a wedding that somebody has still to look at, the latest first. */
export const weddingChangeList = z.object({ items: z.array(weddingChange) });
export type WeddingChangeList = z.infer<typeof weddingChangeList>;
