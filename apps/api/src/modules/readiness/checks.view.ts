import {
  checkDueAt,
  type CheckOwnerSent,
  type ChecklistTemplateItem,
  type FunctionChecks,
  type FunctionStart,
  type ReadinessCheck,
} from "@ampm/core";

import { clockTime, isoDay } from "../../db/stored-times.js";
import type { WeddingFunctionRow } from "../functions/wedding-functions.repository.js";
import { venueNamed } from "../functions/wedding-functions.view.js";
import type { CheckData, CheckRow } from "./checks.repository.js";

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
