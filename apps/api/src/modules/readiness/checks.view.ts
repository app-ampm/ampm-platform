import {
  checkDueAt,
  isExcepted,
  type CheckException,
  type CheckOwnerSent,
  type CheckStanding,
  type ChecklistTemplateItem,
  type FunctionChecks,
  type FunctionStart,
  type ReadinessCheck,
} from "@ampm/core";

import { clockTime, isoDay } from "../../db/stored-times.js";
import type { WeddingFunctionRow } from "../functions/wedding-functions.repository.js";
import { venueNamed } from "../functions/wedding-functions.view.js";
import type { CheckData, CheckRow, ExceptionPatch } from "./checks.repository.js";

/** When a stored function starts, as its checks count from it. */
export const startOf = (row: {
  readonly functionDate: Date;
  readonly startTime: Date | null;
}): FunctionStart => ({
  functionDate: isoDay(row.functionDate),
  startTime: row.startTime && clockTime(row.startTime),
});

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
  const name = row.owner?.name ?? row.ownerName;
  return {
    id: row.id,
    title: row.title,
    isRequired: row.isRequired,
    owner: name === null ? null : { userId: row.ownerUserId, name },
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
    function: { id: row.id, name: row.name, ...start, venue: venueNamed(row)?.name ?? null },
    readiness: row.readinessStatus,
    checks: rows ? rows.map((check) => toCheck(check, start)) : null,
  };
}

/** Whose a check is, as it is stored: one of AMPM's people or a name, never both. */
export const toOwner = (owner: CheckOwnerSent): Pick<CheckData, "ownerUserId" | "ownerName"> => ({
  ownerUserId: owner && "userId" in owner ? owner.userId : null,
  ownerName: owner && "name" in owner ? owner.name : null,
});

/** A check of AMPM's template, as a function is given it. */
export const fromTemplate = (item: ChecklistTemplateItem): CheckData => ({
  title: item.title,
  isRequired: item.isRequired,
  ownerUserId: null,
  ownerName: item.ownerName,
  dueAt: null,
  minutesBefore: item.minutesBefore,
});
