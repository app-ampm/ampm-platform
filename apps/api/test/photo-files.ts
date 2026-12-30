import { STORAGE_ADAPTER, type StorageAdapter } from "../src/storage/storage.types.js";
import type { WeddingDaySuite } from "./wedding-day-suite.js";

/**
 * The files a photo had when this was asked, for a suite that takes the photo off afterwards.
 *
 * @example
 * const files = await filesOf(day, photoId);
 * await files.stored(); // 3: as it was sent, for the page, and in small
 */
export async function filesOf({ suite }: WeddingDaySuite, id: string) {
  const store = suite.app.get<StorageAdapter>(STORAGE_ADAPTER);
  const { storageKey, webKey, thumbnailKey } = await suite.prisma.mediaAsset.findUniqueOrThrow({
    where: { id },
    select: { storageKey: true, webKey: true, thumbnailKey: true },
  });
  const keys = [storageKey, webKey, thumbnailKey].flatMap((key) => key ?? []);
  return {
    /** How many of them the store still has. */
    stored: async (): Promise<number> => {
      const there = await Promise.allSettled(keys.map((key) => store.getObject(key)));
      return there.filter(({ status }) => status === "fulfilled").length;
    },
  };
}
