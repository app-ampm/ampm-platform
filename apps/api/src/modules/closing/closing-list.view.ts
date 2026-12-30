import type { ClosingException, ClosingExceptionStatus, ClosingItem, ClosingKey } from "@ampm/core";

import type { ClosingItemPatch, ClosingItemRow } from "./closing-list.repository.js";
import type { OpenOf } from "./closing-records.service.js";

/** An item nobody asked to leave out, or that needs no leave any more. */
export const NO_EXCEPTION = {
  ...{ exceptionStatus: null, exceptionReason: null, exceptionCover: null },
  ...{ exceptionAskedBy: null, exceptionAskedAt: null },
  ...{ exceptionAnswer: null, exceptionAnsweredBy: null, exceptionAnsweredAt: null },
  exceptionOpen: [],
} satisfies ClosingItemPatch;

/** Whether everything that is open now was open when somebody asked for leave (D-449). */
export const isAllAskedFor = (
  { exceptionOpen }: Pick<ClosingItemRow, "exceptionOpen">,
  { ids }: Pick<OpenOf, "ids">,
): boolean => ids.every((id) => exceptionOpen.includes(id));

/**
 * How leave for an item stands now: what was allowed is over as soon as something is open that nobody asked about, and
 * somebody has to ask again.
 *
 * @example
 * standingOf(allowedForTheShawl, { ids: ["shawl", "ring"] }); // "ended"
 */
export function standingOf(
  row: Pick<ClosingItemRow, "exceptionStatus" | "exceptionOpen">,
  open: Pick<OpenOf, "ids">,
): ClosingExceptionStatus | null {
  if (row.exceptionStatus !== "allowed") return row.exceptionStatus;
  return isAllAskedFor(row, open) ? "allowed" : "ended";
}

/** The exception of a stored item, whole or not at all (the database holds it to that). */
function exceptionOf(row: ClosingItemRow, open: OpenOf): ClosingException | null {
  const status = standingOf(row, open);
  const { exceptionReason: reason, exceptionCover: cover, exceptionAskedAt: askedAt } = row;
  if (!status || reason === null || cover === null || !askedAt) return null;
  return {
    ...{ status, reason, cover },
    askedBy: row.asker?.name ?? null,
    askedAt: askedAt.toISOString(),
    answer: row.exceptionAnswer,
    answeredBy: row.answerer?.name ?? null,
    answeredAt: row.exceptionAnsweredAt?.toISOString() ?? null,
  };
}

/** An item as it stands; one nobody has touched yet has no row, and is as its row will be made. */
export const toClosingItem = (
  key: ClosingKey,
  row: ClosingItemRow | undefined,
  open: OpenOf,
): ClosingItem => ({
  ...{ key, open: open.words },
  isTicked: row?.status === "done",
  tickedBy: row?.completer?.name ?? null,
  tickedAt: row?.completedAt?.toISOString() ?? null,
  exception: row ? exceptionOf(row, open) : null,
  version: row?.version ?? 1,
});
