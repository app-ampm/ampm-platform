import { onlineManager, type QueryClient } from "@tanstack/react-query";
import { isAppError, type ErrorCode } from "@ampm/core";
import { z } from "zod";

import { isUnwordedFailure, type ApiClient } from "./client";
import { incidentPhotoPath } from "./hooks/use-incident-photos";
import { incidentsKey } from "./hooks/wedding-keys";
import type { KeptDay, PhonePhoto } from "./kept-answers";
import { bytesOf } from "./picture-bytes";
import { isRefusal } from "./refusals";

/** A photo on a bad signal takes far longer than a page. */
const PHOTO_PATIENCE_MS = 120_000;
/** So many in a row that nobody let through: it isn't the photos, and the rest needn't be tried now. */
const FAILS_IN_A_ROW = 3;
const GONE = "The incident it is of isn’t there";

/** What says that nothing gets through now, or nothing of this person's. */
const NOBODY_THERE: readonly ErrorCode[] = [
  "network_error",
  "app_outdated",
  "unauthenticated",
  "rate_limited",
  "unavailable",
];

/** What AMPM answers is read by the page, when it reads the incidents again. */
const anything = z.unknown();

export interface PhotoSenderOptions {
  readonly client: Pick<ApiClient, "upload">;
  readonly day: Pick<KeptDay, "photos">;
  readonly queries: QueryClient;
}

/**
 * Sends the photos that wait on a phone, one after another; one round at a time, however often it is asked for (D-416).
 *
 *   const sendPhotos = createPhotoSender({ client, day, queries });
 *   await sendPhotos();
 */
export function createPhotoSender({ client, day: { photos }, queries }: PhotoSenderOptions) {
  let isWanted = false;
  let running: Promise<void> | null = null;

  /** Whether something was decided about it. Throws where nothing gets through, so that all of them wait. */
  async function sendOne(photo: PhonePhoto): Promise<boolean> {
    const { id, base64, takenAt, madeBy, ...of } = photo;
    const said = { takenAt, madeBy, sentAt: new Date().toISOString() };
    const path = incidentPhotoPath({ ...of, photoId: id }, said);
    const contentType = "application/octet-stream";
    try {
      const patienceMs = PHOTO_PATIENCE_MS;
      await client.upload(path, {
        ...{ body: bytesOf(base64), contentType, schema: anything, patienceMs },
      });
      await photos.decided(id, null);
    } catch (error) {
      if (!isAppError(error) || NOBODY_THERE.includes(error.code)) throw error;
      const isGone = error.code === "not_found";
      // Something on the way wouldn't let it through, or AMPM fell over it: it goes again the next time.
      if (isUnwordedFailure(error) || !(isGone || isRefusal(error))) return false;
      await photos.decided(id, isGone ? GONE : error.message);
    }
    void queries.invalidateQueries({ queryKey: incidentsKey(photo.projectId) });
    return true;
  }

  async function run(): Promise<void> {
    // Each once a round, whatever became of it: one that couldn't be written off isn't sent for ever.
    const tried: string[] = [];
    let failed = 0;
    try {
      while (isWanted && failed < FAILS_IN_A_ROW) {
        const photo = await photos.next(tried);
        if (photo === null) isWanted = false;
        else {
          tried.push(photo.id);
          failed = (await sendOne(photo)) ? 0 : failed + 1;
        }
      }
    } catch {
      // No answer, or not one that decides anything.
    } finally {
      running = null;
    }
  }

  return (): Promise<void> => {
    if (!onlineManager.isOnline()) return Promise.resolve();
    isWanted = true;
    running ??= run();
    return running;
  };
}
