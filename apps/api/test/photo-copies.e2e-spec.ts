import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { MediaGalleryItem } from "@ampm/core";
import sharp from "sharp";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { CopyRenewal } from "../src/modules/media/copy-renewal.service.js";
import { requestContext } from "../src/common/request-context.js";
import { MediaService } from "../src/modules/media/media.service.js";
import { everyCopyOf } from "../src/modules/media/photo-copies.js";
import { STORAGE_ADAPTER, type StorageAdapter } from "../src/storage/storage.types.js";
import { startApi, type TestApi } from "./start-api.js";

/*
 * The copies of a photo that the pages show (D-469): three sizes, WebP, and how the photos kept before get them. Every
 * photo here belongs to a hotel that isn't there, so no page shows one and they all go at the end.
 */

describe("A photo's copies (e2e)", () => {
  let app: TestApi["app"];
  let prisma: PrismaService;
  let store: StorageAdapter;
  let folder: string;
  const hotelId = randomUUID();

  /** A photo as it was kept before: the file, and two copies in its own format. */
  async function photoOfBefore({ isLost = false } = {}) {
    const storageKey = `hotel/${hotelId}/${randomUUID()}`;
    const canvas = { width: 2000, height: 1000, channels: 3, background: "teal" } as const;
    const photo = await sharp({ create: canvas }).jpeg().toBuffer();
    if (!isLost) await store.putObject(storageKey, photo, "image/jpeg");
    const keys = { webKey: `${storageKey}.web`, thumbnailKey: `${storageKey}.thumb` };
    for (const key of Object.values(keys)) await store.putObject(key, photo, "image/jpeg");
    const row = {
      ownerType: "hotel",
      ownerId: hotelId,
      kind: "image",
      mimeType: "image/jpeg",
      storageKey,
      ...keys,
      sizeBytes: photo.length,
      scanStatus: "clean",
      visibility: "client",
      rightsStatus: "owned",
      uploadedBy: randomUUID(),
    } as const;
    const { id } = await prisma.mediaAsset.create({ data: row });
    return { id, row };
  }

  const isThere = (key: string): Promise<boolean> =>
    store.getObject(key).then(
      () => true,
      () => false,
    );
  const gallery = (): Promise<MediaGalleryItem[]> =>
    requestContext.run(
      { requestId: "copies", ip: null, principal: null, access: null, takesNewFields: true },
      () => app.get(MediaService).clientGallery("hotel", hotelId, "client"),
    );
  const served = async (url: string) => {
    const file = await request(app.getHttpServer()).get(url).buffer(true);
    const { format, width } = await sharp(file.body).metadata();
    return [file.status, file.headers["content-type"], format, width];
  };

  beforeAll(async () => {
    folder = await mkdtemp(join(tmpdir(), "ampm-copies-"));
    process.env["STORAGE_LOCAL_DIR"] = folder;
    ({ app } = await startApi());
    prisma = app.get(PrismaService);
    store = app.get<StorageAdapter>(STORAGE_ADAPTER);
  });
  afterAll(async () => {
    await prisma.mediaAsset.deleteMany({ where: { ownerId: hotelId } });
    await app.close();
    await rm(folder, { recursive: true, force: true });
  });

  it("shows a photo of before, then makes it the copies of today and takes the old ones away", async () => {
    const { row } = await photoOfBefore();
    const { storageKey } = row;
    // Another record that shows the same file: the next version of a design begins with the pictures of the last.
    const second = await prisma.mediaAsset.create({ data: row });
    const [before] = await gallery();
    expect(await served(before?.mediumUrl ?? "")).toEqual([200, "image/jpeg", "jpeg", 2000]);

    const { renewed } = await app.get(CopyRenewal).run();
    expect(renewed).toBeGreaterThanOrEqual(1);

    for (const item of await gallery()) {
      expect(await served(item.webUrl)).toEqual([200, "image/webp", "webp", 1600]);
      expect(await served(item.mediumUrl ?? "")).toEqual([200, "image/webp", "webp", 800]);
      expect(await served(item.thumbnailUrl)).toEqual([200, "image/webp", "webp", 400]);
    }
    const files = await Promise.all([storageKey, ...everyCopyOf(storageKey)].map(isThere));
    expect(files).toEqual([true, true, true, true, false, false]);
    const { webKey, uploadStartedAt } = await prisma.mediaAsset.findUniqueOrThrow({
      where: { id: second.id },
    });
    expect([webKey, uploadStartedAt]).toEqual([`${storageKey}.web.webp`, null]);
  });

  it("leaves no copy behind of a photo that is deleted while they are made", async () => {
    const { id, row } = await photoOfBefore();
    const read = store.getObject.bind(store);
    const reading = vi.spyOn(store, "getObject").mockImplementation(async (key) => {
      const bytes = await read(key);
      if (key === row.storageKey) await prisma.mediaAsset.delete({ where: { id } });
      return bytes;
    });
    await app.get(CopyRenewal).run();
    reading.mockRestore();
    const copies = await Promise.all(everyCopyOf(row.storageKey).map(isThere));
    expect(copies).not.toContain(true);
  });

  it("leaves a photo alone while its file is replaced, and one whose file is lost as it was", async () => {
    const replaced = await photoOfBefore();
    const uploadStartedAt = new Date();
    await prisma.mediaAsset.update({ where: { id: replaced.id }, data: { uploadStartedAt } });
    const lost = await photoOfBefore({ isLost: true });

    const now = new Date();
    const { failed } = await app.get(CopyRenewal).run(now);
    expect(failed).toBeGreaterThanOrEqual(2);

    const rows = await prisma.mediaAsset.findMany({
      where: { id: { in: [replaced.id, lost.id] } },
      orderBy: { createdAt: "asc" },
    });
    expect(rows.map((row) => [row.webKey, row.uploadStartedAt])).toEqual([
      [replaced.row.webKey, uploadStartedAt],
      [lost.row.webKey, null],
    ]);
    expect(await isThere(`${lost.row.storageKey}.web`)).toBe(true);
    const run = await prisma.jobRun.findFirstOrThrow({
      where: { idempotencyKey: `media.renew_copies.${now.toISOString()}` },
    });
    expect(run).toMatchObject({ status: "succeeded", detailJson: { failed } });
  });
});
