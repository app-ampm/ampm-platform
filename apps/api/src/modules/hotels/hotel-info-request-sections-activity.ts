import type { Prisma } from "../../generated/prisma/client.js";

/*
 * The section progress of hotel information requests, for the inbox (TW-99). The hotel form owns the
 * writing of a request's sections; the request owns this read of them. Kept out of the request repository
 * so that file stays within its length.
 */

/** A request's section progress: how many sections are done, and when a section last changed. */
export interface SectionsActivity {
  readonly sectionsDone: number;
  readonly lastEditedAt: Date | null;
}

/**
 * How many sections each request has marked done or "no change", and when any of its sections last
 * changed. A request with no sections is absent from the map. Two grouped reads, one after the other, so
 * it is safe on a transaction's single connection.
 */
export async function sectionsActivityOf(
  db: Prisma.TransactionClient,
  requestIds: readonly string[],
): Promise<Map<string, SectionsActivity>> {
  const out = new Map<string, SectionsActivity>();
  if (requestIds.length === 0) return out;
  const ids = [...requestIds];
  const edits = await db.hotelInfoRequestSection.groupBy({
    by: ["requestId"],
    where: { requestId: { in: ids }, deletedAt: null },
    _max: { lastEditedAt: true },
  });
  const done = await db.hotelInfoRequestSection.groupBy({
    by: ["requestId"],
    where: {
      requestId: { in: ids },
      deletedAt: null,
      OR: [{ isComplete: true }, { noChanges: true }],
    },
    _count: true,
  });
  const doneBy = new Map(done.map((group) => [group.requestId, group._count]));
  for (const group of edits) {
    out.set(group.requestId, {
      sectionsDone: doneBy.get(group.requestId) ?? 0,
      lastEditedAt: group._max.lastEditedAt,
    });
  }
  return out;
}
