import { HOTEL_FORM_FILE_ERRORS } from "@ampm/core";
import { describe, expect, it, vi } from "vitest";

import { uploadRefusal } from "../../../common/upload-refusal.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { AuditService } from "../../../policy/audit.service.js";
import type { DocumentsService } from "../../documents/documents.service.js";
import type { MediaIntakeService } from "../../media/media-intake.service.js";
import type { MediaService } from "../../media/media.service.js";
import {
  formOpenSessions,
  formSession,
  formSubmission,
  formSubmissions,
  submittedRequest,
} from "../testing/hotel-form-draft-fixtures.js";
import { DOC_ID, FILE_A, FILE_B, formFile, MEDIA_ID } from "../testing/hotel-form-file-fixtures.js";
import { FORM_LATER, FORM_NOW, FORM_REQUEST_ID, FORM_TX } from "../testing/hotel-form-fixtures.js";
import { HotelFormFileContent } from "./hotel-form-file-content.service.js";
import type { FileRow, HotelFormFilesRepository } from "./hotel-form-files.repository.js";
import type { HotelFormSectionsRepository } from "./hotel-form-sections.repository.js";

/*
 * A registered file's bytes (D-197 §3): one send holds the file at a time, the body must be the size
 * registered, a document is kept through DocumentsService and a photo through the media intake under the
 * key planned for the file, and the file is marked kept in the same transaction, under the request's lock,
 * retiring the file it replaces. A refused file is marked rejected with its reason; any other failure
 * gives the claim back.
 */

const SIZE = 4096;
const BYTES = Buffer.alloc(SIZE, 1);
const KEY = `hotel_info_request/${FORM_REQUEST_ID}/files/${FILE_B}`;
const SHA = "c".repeat(64);

interface Options {
  readonly file?: FileRow | null;
  readonly claimed?: boolean;
  readonly stored?: boolean;
  readonly locked?: ReturnType<typeof formSubmission>;
}

function waiting(over: Partial<FileRow> = {}): FileRow {
  return formFile({
    id: FILE_B,
    status: "registered",
    declaredSizeBytes: SIZE,
    sizeBytes: null,
    sha256: null,
    detectedType: null,
    storedAt: null,
    registeredUntil: FORM_LATER,
    ...over,
  });
}

function build(options: Options = {}) {
  const file = options.file === undefined ? waiting() : options.file;
  const kept = formFile({ id: FILE_B, status: "stored", documentId: DOC_ID });
  const files = {
    find: vi.fn().mockResolvedValueOnce(file).mockResolvedValue(kept),
    claimContent: vi.fn(async () => options.claimed ?? true),
    releaseContent: vi.fn(async () => undefined),
    markRejected: vi.fn(async () => undefined),
    markStored: vi.fn(async () => options.stored ?? true),
    markRemoved: vi.fn(async () => true),
    countStoredFactSheets: vi.fn(async () => 1),
  };
  const sections = { find: vi.fn(async () => null), setComplete: vi.fn() };
  const documents = {
    store: vi.fn(async (_input: unknown, _actor: unknown, attach: Attach) => {
      await attach({ id: DOC_ID, sizeBytes: SIZE }, FORM_TX, {
        kind: "pdf",
        checksum: SHA,
        sizeBytes: SIZE,
      });
    }),
  };
  const photos = {
    storePhoto: vi.fn(async (_input: unknown, attach: PhotoAttach) => {
      await attach({ asset: { id: MEDIA_ID }, kept: BYTES, sha256: SHA, kind: "jpeg" }, FORM_TX);
    }),
  };
  const media = { ownedThumbnailUrls: vi.fn(async () => new Map<string, string>()) };
  const audit = { record: vi.fn(async () => undefined) };
  const submissions = formSubmissions(options.locked ?? formSubmission());
  const service = new HotelFormFileContent(
    files as unknown as HotelFormFilesRepository,
    sections as unknown as HotelFormSectionsRepository,
    submissions.typed,
    formOpenSessions().typed,
    documents as unknown as DocumentsService,
    photos as unknown as MediaIntakeService,
    media as unknown as MediaService,
    audit as unknown as AuditService,
  );
  return { service, files, sections, documents, photos, audit };
}

type Attach = (
  document: { id: string; sizeBytes: number },
  tx: Prisma.TransactionClient,
  kept: { kind: string; checksum: string; sizeBytes: number },
) => Promise<void>;
type PhotoAttach = (photo: unknown, tx: Prisma.TransactionClient) => Promise<void>;

const body = (bytes: Buffer) => vi.fn(async (_limit: number) => bytes);

describe("HotelFormFileContent.send", () => {
  it("keeps a document under its planned key, marking it kept with what the checks found", async () => {
    const built = build();
    const read = body(BYTES);
    const view = await built.service.send(formSession(), FILE_B, read, FORM_NOW);
    expect(view).toMatchObject({ id: FILE_B, status: "stored" });
    expect(read).toHaveBeenCalledWith(SIZE);
    expect(built.files.claimContent).toHaveBeenCalledWith(FILE_B, FORM_REQUEST_ID, KEY, FORM_NOW);
    expect(built.documents.store).toHaveBeenCalledWith(
      expect.objectContaining({
        owner: { ownerType: "hotel_info_request", ownerId: FORM_REQUEST_ID },
        documentType: "fact_sheet",
        intakeFileId: FILE_B,
        storageKey: KEY,
      }),
      null,
      expect.any(Function),
    );
    expect(built.files.markStored).toHaveBeenCalledWith(
      FILE_B,
      { detectedType: "pdf", sizeBytes: SIZE, sha256: SHA, kept: { documentId: DOC_ID } },
      FORM_NOW,
      FORM_TX,
    );
    expect(built.sections.find).toHaveBeenCalled(); // a fact sheet refreshes its section
  });

  it("keeps a photo through the intake, and retires the file it replaces", async () => {
    const built = build({ file: waiting({ slot: "photo_property", replacesFileId: FILE_A }) });
    await built.service.send(formSession(), FILE_B, body(BYTES), FORM_NOW);
    expect(built.photos.storePhoto).toHaveBeenCalledWith(
      expect.objectContaining({
        requestId: FORM_REQUEST_ID,
        intakeFileId: FILE_B,
        storageKey: KEY,
      }),
      expect.any(Function),
    );
    expect(built.files.markStored).toHaveBeenCalledWith(
      FILE_B,
      expect.objectContaining({ detectedType: "jpeg", kept: { mediaId: MEDIA_ID } }),
      FORM_NOW,
      FORM_TX,
    );
    expect(built.files.markRemoved).toHaveBeenCalledWith(
      FILE_A,
      FORM_REQUEST_ID,
      expect.any(String),
      FORM_NOW,
      FORM_TX,
    );
  });

  it("refuses a file not waiting, or one already being sent, before reading a byte", async () => {
    const read = body(BYTES);
    await expect(
      build({ file: waiting({ status: "rejected" }) }).service.send(
        formSession(),
        FILE_B,
        read,
        FORM_NOW,
      ),
    ).rejects.toMatchObject({ code: "conflict", message: HOTEL_FORM_FILE_ERRORS.notWaiting });
    await expect(
      build({ claimed: false }).service.send(formSession(), FILE_B, read, FORM_NOW),
    ).rejects.toMatchObject({ code: "conflict", message: HOTEL_FORM_FILE_ERRORS.sending });
    await expect(
      build({ file: null }).service.send(formSession(), FILE_B, read, FORM_NOW),
    ).rejects.toMatchObject({ code: "not_found" });
    expect(read).not.toHaveBeenCalled();
  });

  it("gives the claim back for bytes not the size registered, or a read cut off", async () => {
    const short = build();
    await expect(
      short.service.send(formSession(), FILE_B, body(Buffer.alloc(10)), FORM_NOW),
    ).rejects.toMatchObject({
      code: "validation_failed",
      message: HOTEL_FORM_FILE_ERRORS.sizeMismatch,
    });
    expect(short.files.releaseContent).toHaveBeenCalledWith(FILE_B);
    expect(short.files.markRejected).not.toHaveBeenCalled();
    const cut = build();
    const failing = vi.fn(async () => Promise.reject(new Error("aborted")));
    await expect(cut.service.send(formSession(), FILE_B, failing, FORM_NOW)).rejects.toThrow(
      "aborted",
    );
    expect(cut.files.releaseContent).toHaveBeenCalledWith(FILE_B);
  });

  it("marks a file the checks refuse rejected with its reason", async () => {
    const built = build();
    built.documents.store.mockRejectedValueOnce(uploadRefusal("word_document"));
    await expect(
      built.service.send(formSession(), FILE_B, body(BYTES), FORM_NOW),
    ).rejects.toMatchObject({
      code: "unsupported_media_type",
    });
    expect(built.files.markRejected).toHaveBeenCalledWith(FILE_B, "word_document");
    expect(built.files.releaseContent).not.toHaveBeenCalled();
  });

  it("rolls the keeping back when the request was submitted meanwhile", async () => {
    const built = build({ locked: submittedRequest() });
    await expect(
      built.service.send(formSession(), FILE_B, body(BYTES), FORM_NOW),
    ).rejects.toMatchObject({
      code: "conflict",
    });
    expect(built.files.markStored).not.toHaveBeenCalled();
    expect(built.files.releaseContent).toHaveBeenCalledWith(FILE_B);
  });
});
