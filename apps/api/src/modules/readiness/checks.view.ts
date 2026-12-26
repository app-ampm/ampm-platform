import {
  checkDueAt,
  isExcepted,
  type CheckException,
  type CheckStanding,
  type ChecklistTemplateItem,
  type FunctionChecks,
  type FunctionStart,
  type ReadinessCheck,
} from "@ampm/core";

import { holderOf } from "../../common/day-holder.js";
import { startOf, toDayFunction } from "../functions/day-function.view.js";
import type { WeddingFunctionRow } from "../functions/wedding-functions.repository.js";
import type { CheckData, CheckRow, ExceptionPatch } from "./checks.repository.js";

/** When a stored check is due. */
export const dueOf = (
  { dueAt, minutesBefore }: Pick<CheckRow, "dueAt" | "minutesBefore">,
  start: FunctionStart,
): string | null => checkDueAt({ dueAt: dueAt?.toISOString() ?? null, minutesBefore }, start);

/** A check nobody asked an exception for, or whose exception is over because it needs none. */
export const NO_EXCEPTION = {
  exceptionStatus: null,
  exceptionReason: null,
  exceptionCover: null,
  exceptionUntil: null,
  exceptionAskedBy: null,
  exceptionAskedAt: null,
  exceptionAnswer: null,
  exceptionAnsweredBy: null,
  exceptionAnsweredAt: null,
} as const satisfies ExceptionPatch;

/** The exception of a stored check, whole or not at all (the database holds it to that). */
export function exceptionOf(row: CheckRow): CheckException | null {
  const { exceptionStatus: status, exceptionReason: reason, exceptionCover: cover } = row;
  const { exceptionUntil: until, exceptionAskedAt: askedAt } = row;
  if (!status || reason === null || cover === null || !until || !askedAt) return null;
  return {
    status,
    reason,
    cover,
    until: until.toISOString(),
    askedBy: row.asker?.name ?? null,
    askedAt: askedAt.toISOString(),
    answer: row.exceptionAnswer,
    answeredBy: row.answerer?.name ?? null,
    answeredAt: row.exceptionAnsweredAt?.toISOString() ?? null,
  };
}

/** What of a stored check decides how ready its function is at this moment. */
export const standingOf = (row: CheckRow, now: Date): CheckStanding => ({
  status: row.status,
  isRequired: row.isRequired,
  isExcepted: isExcepted(exceptionOf(row), now),
});

/** One check for the wedding's team. */
export function toCheck(row: CheckRow, start: FunctionStart): ReadinessCheck {
  return {
    id: row.id,
    title: row.title,
    isRequired: row.isRequired,
    owner: holderOf(row),
    dueAt: dueOf(row, start),
    status: row.status,
    blockedReason: row.blockedReason,
    doneBy: row.completer?.name ?? null,
    doneAt: row.completedAt?.toISOString() ?? null,
    doneWith: row.doneWith?.description ?? null,
    exception: exceptionOf(row),
    version: row.version,
  };
}

/** One function with its checks; `rows` is undefined until it was given some. */
export function toFunctionChecks(
  row: WeddingFunctionRow,
  rows: readonly CheckRow[] | undefined,
): FunctionChecks {
  const start = startOf(row);
  return {
    function: toDayFunction(row),
    readiness: row.readinessStatus,
    checks: rows ? rows.map((check) => toCheck(check, start)) : null,
  };
}

/** A check of AMPM's template, as a function is given it. */
export const fromTemplate = (item: ChecklistTemplateItem): CheckData => ({
  title: item.title,
  isRequired: item.isRequired,
  ownerUserId: null,
  ownerName: item.ownerName,
  dueAt: null,
  minutesBefore: item.minutesBefore,
});
