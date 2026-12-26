import {
  answerWith,
  readAt,
  weddingOf,
  type DecidedChange,
  type KeptDay,
  type WaitingChanges,
} from "@ampm/api-client";
import { phoneChange, timedUuid, type NewPhoneChange } from "@ampm/core";

import { keepsNow, ownerOf, standingOf, type DayKnown } from "./day-known";
import { standingFrom } from "./day-lists";
import { nameOf } from "./day-reads";
import type { DayTables } from "./day-vault";

/** Does something with the file, in its turn, while it is known whose it is. */
type Within = <T>(
  work: (tables: DayTables, known: DayKnown) => Promise<T>,
) => Promise<T | undefined>;

export interface OwnListOptions {
  readonly within: Within;
  readonly random: () => string;
  readonly now: () => Date;
  /** Tells the pages that something waits which didn't, or waits no more. */
  readonly tell: () => void;
}

/** What waits to be sent of what its owner did. */
export async function waitingOf({ changes }: DayTables, known: DayKnown): Promise<WaitingChanges> {
  return { ...(await changes.waiting(known.ownerId)), by: ownerOf(known) };
}

/**
 * Puts what AMPM took on the answer kept of it, before it leaves the list: the signal may go again before the page is
 * read anew, and it would look as if it had never been done.
 */
async function putOnKept({ answers, changes }: DayTables, known: DayKnown, taken: DecidedChange) {
  const change = (await changes.waiting(known.ownerId)).changes.find(({ id }) => id === taken.id);
  if (change === undefined) return;
  const path = readAt(change);
  const kept = await answers.at(path);
  if (kept === undefined) return;
  const data = answerWith(path, kept.data, { changes: [change], by: ownerOf(known) });
  await answers.put(path, weddingOf(path, data), data);
}

/**
 * The phone's own list: what its owner did that AMPM hasn't decided yet, or didn't take (D-413).
 *
 *   const list = ownList({ within, random, now, tell });
 *   await list.put({ kind: "check_mark", … });
 */
export function ownList({ within, random, now, tell }: OwnListOptions) {
  const put = (made: NewPhoneChange) =>
    within(async (tables, known) => {
      const at = now();
      if (standingOf(known, at) !== "open" || !keepsNow(known, made.projectId, at)) return null;
      const stamped = { id: timedUuid(random(), at.getTime()), happenedAt: at.toISOString() };
      const change = phoneChange.safeParse({ ...stamped, ...made }).data;
      if (change === undefined) return null;
      const name = await nameOf(change, tables.answers, await waitingOf(tables, known));
      await tables.changes.add(known.ownerId, change, name);
      tell();
      return { change, by: ownerOf(known) };
    });
  const decided = (all: readonly DecidedChange[]) =>
    within(async (tables, known) => {
      for (const each of all) {
        if (each.outcome === "applied") await putOnKept(tables, known, each);
        await tables.changes.decided(each);
      }
      await tables.changes.keepWordsOnly(known.weddings.map(({ wedding }) => wedding.id));
      if (all.length > 0) tell();
    });
  const list: Pick<KeptDay, "put" | "waiting" | "decided" | "standing" | "seen"> = {
    put: async (made) => (await put(made)) ?? null,
    waiting: async () => (await within(waitingOf)) ?? null,
    decided,
    standing: async () =>
      (await within(async ({ changes }, known) =>
        standingFrom(known, await changes.all(known.ownerId)),
      )) ?? null,
    seen: (ids) => within(({ changes }, { ownerId }) => changes.seen(ownerId, ids)),
  };
  return list;
}
