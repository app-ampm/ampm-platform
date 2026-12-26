import { indiaDay, type WeddingArchiving } from "@ampm/core";

import { weddingAccess } from "../../policy/wedding-state.js";
import type { WeddingRow } from "../projects/wedding-projects.repository.js";
import type { ArchivingRow } from "./archivings.repository.js";

type Named = { readonly name: string } | null;

const done = (who: Named, at: Date) => ({ by: who?.name ?? null, at: at.toISOString() });

/** With why, where there is one: the table keeps the three together. */
const doneWithWhy = (who: Named, at: Date | null, reason: string | null) =>
  at === null || reason === null ? null : { ...done(who, at), reason };

/** What becomes of a closed wedding, as whoever runs it and a Super Admin read it (D-429). */
export function toWeddingArchiving(
  wedding: Pick<WeddingRow, "status" | "clientAccessUntil" | "archivedAt" | "archiver">,
  row: ArchivingRow | null,
  againDays: number,
  now: Date,
): WeddingArchiving {
  const { clientAccessUntil: until, archivedAt } = wedding;
  const isOpenQuestion = archivedAt === null && row !== null && row.refusedAt === null;
  return {
    readUntil: until && indiaDay(until),
    isReading: weddingAccess(wedding, now) === "closed_in_window",
    archived: archivedAt && done(wedding.archiver, archivedAt),
    asked: isOpenQuestion && row.askedAt ? done(row.asker, row.askedAt) : null,
    refused:
      row && archivedAt === null
        ? doneWithWhy(row.refuser, row.refusedAt, row.refusedReason)
        : null,
    again: row && doneWithWhy(row.opener, row.againAt, row.againReason),
    againDays,
  };
}
