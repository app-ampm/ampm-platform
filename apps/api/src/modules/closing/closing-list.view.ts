import type { ClosingException, ClosingItem, ClosingKey } from "@ampm/core";

import type { ClosingItemPatch, ClosingItemRow } from "./closing-list.repository.js";

/** An item nobody asked to leave out, or that needs no leave any more. */
export const NO_EXCEPTION = {
  ...{ exceptionStatus: null, exceptionReason: null, exceptionCover: null },
  ...{ exceptionAskedBy: null, exceptionAskedAt: null },
  ...{ exceptionAnswer: null, exceptionAnsweredBy: null, exceptionAnsweredAt: null },
} as const satisfies ClosingItemPatch;

/** The exception of a stored item, whole or not at all (the database holds it to that). */
function exceptionOf(row: ClosingItemRow): ClosingException | null {
  const { exceptionStatus: status, exceptionReason: reason, exceptionCover: cover } = row;
  const { exceptionAskedAt: askedAt } = row;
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
  open: string | null,
): ClosingItem => ({
  ...{ key, open },
  isTicked: row?.status === "done",
  tickedBy: row?.completer?.name ?? null,
  tickedAt: row?.completedAt?.toISOString() ?? null,
  exception: row ? exceptionOf(row) : null,
  version: row?.version ?? 1,
});
