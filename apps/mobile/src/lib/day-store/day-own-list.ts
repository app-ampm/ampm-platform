import { answerWith, readAt, weddingOf, type DecidedChange, type KeptDay } from "@ampm/api-client";
import { phoneChange, timedUuid, type NewPhoneChange } from "@ampm/core";

import { keepsNow, namesOf, ownerOf, standingOf, type DayKnown } from "./day-known";
import { standingFrom } from "./day-lists";
import { ownPhotos } from "./day-own-photos";
import { nameOf } from "./day-reads";
import type { DayTables } from "./day-vault";
import { waitingOf, type OwnListOptions } from "./day-waiting";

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
      await tables.changes.keepWordsOnly([...namesOf(known).keys()]);
      if (all.length > 0) tell();
    });
  const list: Pick<KeptDay, "put" | "waiting" | "decided" | "photos" | "standing" | "seen"> = {
    put: async (made) => (await put(made)) ?? null,
    waiting: async () => (await within(waitingOf)) ?? null,
    decided,
    photos: ownPhotos({ within, random, now, tell }),
    standing: async () =>
      (await within(async ({ changes, photos }, known) => {
        const { ownerId } = known;
        const list = { changes: await changes.all(ownerId), photos: await photos.all(ownerId) };
        return standingFrom(known, list, now());
      })) ?? null,
    seen: (ids) =>
      within(async ({ changes, photos }, { ownerId }) => {
        await changes.seen(ownerId, ids);
        await photos.seen(ownerId, ids);
      }),
  };
  return list;
}
