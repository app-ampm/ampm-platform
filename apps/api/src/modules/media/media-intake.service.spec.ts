import { UPLOAD_REFUSAL_MESSAGES } from "@ampm/core";
import { describe, expect, it, vi } from "vitest";

import type { AppLogger } from "../../common/logger.service.js";
import { UploadRefusedError } from "../../common/upload-refusal.js";
import type { AuditService } from "../../policy/audit.service.js";
import type { AvScanner } from "../../storage/av-scanner.js";
import type { ImageProcessor } from "../../storage/image.processor.js";
import type { StorageAdapter } from "../../storage/storage.types.js";
import { contentFixture } from "../documents/testing/documents-service.js";
import type { MediaIntakeRepository } from "./media-intake.repository.js";
import { MediaIntakeService } from "./media-intake.service.js";
import type { MediaRepository } from "./media.repository.js";
import { INTAKE_MAX_EDGE, PhotoStore } from "./photo-store.service.js";

/*
 * The hotel form's photos (D-197 §3): checked by their bytes (JPEG, PNG or WebP only), capped, scanned,
 * then kept stripped at 2,560 px with the copies the pages show made from that, one image at a time,
 * as a request-owned, internal, consent_required asset with no uploader. Nothing is written before every
 * check passed, and the bytes are removed when the row does not commit.
 */

const KEY = "hotel_info_request/r1/files/f1";
const TX = { kind: "tx" };
const JPEG = contentFixture("pillow-12.2.0.jpg");

function build(
  options: { readonly scan?: "clean" | "infected"; readonly attachFails?: boolean } = {},
) {
  const derive = vi.fn<ImageProcessor["derive"]>(async (_input, edge) => Buffer.from([edge % 256]));
  const copy = vi.fn<ImageProcessor["copy"]>(async (_input, edge) => Buffer.from([edge % 256]));
  const putObject = vi.fn(async (_key: string, _body: Buffer, _type?: string) => undefined);
  const deleteObject = vi.fn(async (_key: string) => undefined);
  const createIntake = vi.fn(async () => ({ id: "asset-1", ownerType: "hotel_info_request" }));
  const audit = { record: vi.fn(async () => undefined) };
  const photos = new PhotoStore(
    { putObject, deleteObject } as unknown as StorageAdapter,
    { scan: vi.fn(async () => options.scan ?? "clean") } as unknown as AvScanner,
    { derive, copy } as unknown as ImageProcessor,
    { info: vi.fn(), warn: vi.fn(), error: vi.fn() } as unknown as AppLogger,
  );
  const service = new MediaIntakeService(
    {
      transaction: async (work: (tx: unknown) => unknown) => work(TX),
    } as unknown as MediaRepository,
    { createIntake } as unknown as MediaIntakeRepository,
    audit as unknown as AuditService,
    photos,
  );
  const attach = vi.fn(async () => {
    if (options.attachFails) throw new Error("the request was submitted meanwhile");
  });
  return { service, derive, copy, putObject, deleteObject, createIntake, audit, attach };
}

const input = (bytes: Buffer, capBytes = 20 * 1024 * 1024) => ({
  requestId: "r1",
  intakeFileId: "f1",
  bytes,
  capBytes,
  storageKey: KEY,
});

describe("MediaIntakeService.storePhoto", () => {
  it("keeps the photo stripped at 2,560 px with its renditions, as a request-owned asset", async () => {
    const built = build();
    const photo = await built.service.storePhoto(input(JPEG), built.attach);
    expect(built.derive.mock.calls.map(([, edge]) => edge)).toEqual([INTAKE_MAX_EDGE]);
    expect(built.copy.mock.calls.map(([, edge]) => edge)).toEqual([1600, 800, 400]);
    expect(built.putObject.mock.calls.map(([key]) => key)).toEqual([
      KEY,
      `${KEY}.web.webp`,
      `${KEY}.medium.webp`,
      `${KEY}.thumb.webp`,
    ]);
    expect(built.createIntake).toHaveBeenCalledWith(
      expect.objectContaining({
        requestId: "r1",
        intakeFileId: "f1",
        mimeType: "image/jpeg",
        sizeBytes: 1,
      }),
      TX,
    );
    expect(photo).toMatchObject({ kind: "jpeg", sha256: expect.stringMatching(/^[0-9a-f]{64}$/) });
    expect(built.attach).toHaveBeenCalledWith(photo, TX);
    expect(built.audit.record).toHaveBeenCalled();
  });

  it("refuses a PDF as a photo, an oversized photo and an infected one, writing nothing", async () => {
    const pdf = build();
    const refusal = await pdf.service
      .storePhoto(input(Buffer.from("%PDF-1.7\n%%EOF\n")), pdf.attach)
      .catch((error: unknown) => error);
    expect(refusal).toBeInstanceOf(UploadRefusedError);
    const big = build();
    await expect(big.service.storePhoto(input(JPEG, 10), big.attach)).rejects.toMatchObject({
      reason: "over_cap",
    });
    const infected = build({ scan: "infected" });
    await expect(infected.service.storePhoto(input(JPEG), infected.attach)).rejects.toMatchObject({
      reason: "infected",
    });
    for (const built of [pdf, big, infected]) expect(built.putObject).not.toHaveBeenCalled();
  });

  it("refuses bytes that will not decode as image_undecodable", async () => {
    const built = build();
    built.derive.mockRejectedValueOnce(new Error("vips: bad header"));
    await expect(built.service.storePhoto(input(JPEG), built.attach)).rejects.toMatchObject({
      reason: "image_undecodable",
      message: UPLOAD_REFUSAL_MESSAGES.image_undecodable,
    });
  });

  it("removes every object written when the row does not commit", async () => {
    const built = build({ attachFails: true });
    await expect(built.service.storePhoto(input(JPEG), built.attach)).rejects.toThrow("submitted");
    expect(built.deleteObject.mock.calls.map(([key]) => key)).toEqual([
      KEY,
      `${KEY}.web.webp`,
      `${KEY}.medium.webp`,
      `${KEY}.thumb.webp`,
      `${KEY}.web`,
      `${KEY}.thumb`,
    ]);
  });
});
