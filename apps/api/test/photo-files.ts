import { everyCopyOf } from "../src/modules/media/photo-copies.js";
import { STORAGE_ADAPTER, type StorageAdapter } from "../src/storage/storage.types.js";
import type { WeddingDaySuite } from "./wedding-day-suite.js";

/**
 * The files a photo had when this was asked, for a suite that takes the photo off afterwards.
 *
 * @example
 * const files = await filesOf(day, photoId);
 * await files.stored(); // 4: as it was sent, and its three copies
 */
export async function filesOf({ suite }: WeddingDaySuite, id: string) {
  const store = suite.app.get<StorageAdapter>(STORAGE_ADAPTER);
  const { storageKey } = await suite.prisma.mediaAsset.findUniqueOrThrow({
    where: { id },
    select: { storageKey: true },
  });
  const keys = [storageKey, ...everyCopyOf(storageKey)];
  return {
    /** How many of them the store still has. */
    stored: async (): Promise<number> => {
      const there = await Promise.allSettled(keys.map((key) => store.getObject(key)));
      return there.filter(({ status }) => status === "fulfilled").length;
    },
  };
}
