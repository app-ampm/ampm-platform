import type { KeptPhotos, NewPhonePhoto } from "@ampm/api-client";
import { timedUuid } from "@ampm/core";

import { keepsNow, standingOf } from "./day-known";
import { MAX_PHOTOS_HELD } from "./day-photos";
import { incidentName } from "./day-reads";
import { waitingOf, type OwnListOptions } from "./day-waiting";

/**
 * The photos its owner took that AMPM hasn't got yet (D-416): each with its own id and time, and never more than the phone
 * has room for.
 *
 *   const photos = ownPhotos({ within, random, now, tell });
 *   await photos.put({ projectId, incidentId, base64 });
 */
export function ownPhotos({ within, random, now, tell }: OwnListOptions): KeptPhotos {
  const put = (made: NewPhonePhoto) =>
    within(async (tables, known) => {
      const at = now();
      if (standingOf(known, at) !== "open" || !keepsNow(known, made.projectId, at)) return null;
      if ((await tables.photos.unsent()) >= MAX_PHOTOS_HELD) return "full";
      const id = timedUuid(random(), at.getTime());
      const taken = { id, takenAt: at.toISOString(), madeBy: known.ownerId };
      const name = await incidentName(made, tables.answers, await waitingOf(tables, known));
      await tables.photos.add({ ...made, ...taken }, name);
      tell();
      return "kept";
    });
  return {
    put: async (made) => (await put(made)) ?? null,
    next: async (passedOver) =>
      (await within(({ photos }, { ownerId }) => photos.next(ownerId, passedOver))) ?? null,
    decided: (id, refusal) =>
      within(async ({ photos }) => {
        await photos.decided(id, refusal);
        tell();
      }),
  };
}
