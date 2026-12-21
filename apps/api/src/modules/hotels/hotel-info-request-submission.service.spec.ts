import { AppError, hotelFormRevisionAnswersOf, hotelInfoRequestSubmissionView } from "@ampm/core";
import { describe, expect, it, vi } from "vitest";

import type { AuditService } from "../../policy/audit.service.js";
import { staffPrincipal } from "../../policy/testing/staff-principal.js";
import type { DocumentsService } from "../documents/documents.service.js";
import type { MediaService } from "../media/media.service.js";
import type {
  HotelInfoRequestSubmissionRepository,
  SubmissionData,
  SubmissionFileLinkRow,
} from "./hotel-info-request-submission.repository.js";
import {
  HotelInfoRequestSubmissionService,
  NO_SUBMISSION_YET,
} from "./hotel-info-request-submission.service.js";
import type { HotelInfoRequestsRepository, RequestRow } from "./hotel-info-requests.repository.js";
import { requestRow } from "./testing/info-request-fixtures.js";

/*
 * The read-only submission (plan §4.6, Slice 8b): the request must exist (404, as the detail answers),
 * the caller must hold the full view (403, because the submission is RESTRICTED-CONTACT), and the request
 * must have a submission (404). The 7.5 chip reads the submitter's revision-bound answer; the mobile chip
 * is set only when every contributor was verified by SMS.
 */

const REQUEST_ID = "0192f1a0-0000-7000-8000-0000000000b1";
const PERSON_ID = "0192f1a0-0000-7000-8000-0000000000c1";

const answers = hotelFormRevisionAnswersOf({});

function data(over: Partial<SubmissionData> = {}): SubmissionData {
  return {
    revision: 1,
    submittedAt: new Date("2026-12-01T10:00:00.000Z"),
    answersHash: "a".repeat(64),
    answers,
    photoPermission: "yes",
    contributors: [
      {
        id: PERSON_ID,
        fullName: "Asha Rao",
        designation: "Sales",
        phoneVerifiedAt: null,
        events: [],
      },
    ],
    corrections: [],
    revisionFiles: [],
    files: [],
    ...over,
  };
}

const FILE_ID = "0192f1a0-0000-7000-8000-0000000000f1";
const PHOTO_ID = "0192f1a0-0000-7000-8000-0000000000f2";
const DOCUMENT_ID = "0192f1a0-0000-7000-8000-0000000000e1";
const MEDIA_ID = "0192f1a0-0000-7000-8000-0000000000e2";
const HOTEL_ID = "0192f1a0-0000-7000-8000-0000000000a1";
const DOCUMENT_FILE = { documentId: DOCUMENT_ID, mediaId: null, adoptedAt: null };
const PHOTO_FILE = { documentId: null, mediaId: MEDIA_ID, adoptedAt: null };
const SHA = "b".repeat(64);
const LINK = { url: "/documents/links/l1/t", expiresAt: "2026-12-01T10:15:00.000Z" };
const PHOTO_LINK = { url: "/media/blob?key=k&sig=s", expiresAt: "2026-12-01T10:15:00.000Z" };

function make(
  opts: {
    present?: boolean;
    submission?: SubmissionData | null;
    file?: SubmissionFileLinkRow | null;
    hotelId?: string;
  } = {},
) {
  const requests = {
    findById: vi.fn(async (): Promise<RequestRow | null> =>
      opts.present === false
        ? null
        : requestRow({ id: REQUEST_ID, ...(opts.hotelId ? { hotelId: opts.hotelId } : {}) }),
    ),
  } as unknown as HotelInfoRequestsRepository;
  const submissions = {
    read: vi.fn(async (): Promise<SubmissionData | null> =>
      opts.submission === undefined ? data() : opts.submission,
    ),
    findFile: vi.fn(async () => (opts.file === undefined ? null : opts.file)),
  } as unknown as HotelInfoRequestSubmissionRepository;
  const documents = { mintLink: vi.fn(async () => LINK) };
  const media = { ownedDownloadUrl: vi.fn(async () => PHOTO_LINK) };
  const audit = { record: vi.fn(async () => undefined) };
  const service = new HotelInfoRequestSubmissionService(
    requests,
    submissions,
    documents as unknown as DocumentsService,
    media as unknown as MediaService,
    audit as unknown as AuditService,
  );
  return { service, requests, submissions, documents, media, audit };
}

describe("HotelInfoRequestSubmissionService", () => {
  it("reads the submission in the full model for the Hotel team", async () => {
    const { service } = make();
    const view = await service.read(REQUEST_ID, staffPrincipal(["HT"]));
    // It parses under the strict view: no RESTRICTED field leaks beyond the model.
    expect(hotelInfoRequestSubmissionView.parse(view)).toMatchObject({
      requestId: REQUEST_ID,
      revision: 1,
      photoPermission: "yes",
      mobileChecked: false,
      contributors: [{ id: PERSON_ID, mobileChecked: false }],
    });
  });

  it("says when a contributor asked for their details to be removed", async () => {
    const asked = { occurredAt: new Date("2026-12-02T09:00:00.000Z") };
    const { service } = make({
      submission: data({
        contributors: [
          {
            id: PERSON_ID,
            fullName: "Asha",
            designation: "Sales",
            phoneVerifiedAt: null,
            events: [asked],
          },
        ],
      }),
    });
    const view = await service.read(REQUEST_ID, staffPrincipal(["HT"]));
    expect(view.contributors[0]?.removalRequestedAt).toBe("2026-12-02T09:00:00.000Z");
  });

  it("sets the mobile chip only when every contributor was verified by SMS", async () => {
    const { service } = make({
      submission: data({
        contributors: [
          {
            id: PERSON_ID,
            fullName: "Asha",
            designation: "Sales",
            phoneVerifiedAt: new Date(),
            events: [],
          },
        ],
      }),
    });
    expect((await service.read(REQUEST_ID, staffPrincipal(["HT"]))).mobileChecked).toBe(true);
  });

  it("answers the submitter's 7.5 as the repository read it, withdrawn included", async () => {
    for (const permission of ["no", "none", "withdrawn"] as const) {
      const made = make({ submission: data({ photoPermission: permission }) });
      const view = await made.service.read(REQUEST_ID, staffPrincipal(["HT"]));
      expect(view.photoPermission).toBe(permission);
    }
  });

  it("refuses a reader without the full view (SM) with 403, before reading the submission", async () => {
    const { service, submissions } = make();
    const refused = await service.read(REQUEST_ID, staffPrincipal(["SM"])).catch((e: unknown) => e);
    expect(refused).toBeInstanceOf(AppError);
    expect(refused).toMatchObject({ code: "forbidden" });
    expect(submissions.read).not.toHaveBeenCalled();
  });

  it("404 when the request does not exist", async () => {
    const { service } = make({ present: false });
    const refused = await service.read(REQUEST_ID, staffPrincipal(["HT"])).catch((e: unknown) => e);
    expect(refused).toMatchObject({ code: "not_found" });
  });

  it("404 when the request has no submission yet", async () => {
    const { service } = make({ submission: null });
    const refused = await service.read(REQUEST_ID, staffPrincipal(["HT"])).catch((e: unknown) => e);
    expect(refused).toMatchObject({ code: "not_found", message: NO_SUBMISSION_YET });
  });

  it("lists the revision's files as it recorded them, named from their rows (D-197)", async () => {
    const revisionFiles = [
      {
        id: FILE_ID,
        slot: "fact_sheet",
        rowId: null,
        kind: "pdf",
        sizeBytes: 2048,
        sha256: SHA,
        caption: null,
      },
      {
        id: PHOTO_ID,
        slot: "photo_property",
        rowId: null,
        kind: "jpeg",
        sizeBytes: 900,
        sha256: SHA,
        caption: "Lobby",
      },
    ];
    const storedAt = new Date("2026-12-01T09:00:00.000Z");
    const files = [
      {
        id: FILE_ID,
        originalName: "sheet.pdf",
        documentId: DOCUMENT_ID,
        mediaId: null,
        status: "stored",
        storedAt,
        adoptedAt: null,
        uploadedBy: { fullName: "Asha Rao" },
      },
      {
        id: PHOTO_ID,
        originalName: "lobby.jpg",
        documentId: null,
        mediaId: MEDIA_ID,
        status: "removed",
        storedAt,
        adoptedAt: null,
        uploadedBy: { fullName: "Asha Rao" },
      },
    ];
    const { service } = make({ submission: data({ revisionFiles, files }) });
    const view = await service.read(REQUEST_ID, staffPrincipal(["HT"]));
    expect(hotelInfoRequestSubmissionView.parse(view).files).toEqual([
      expect.objectContaining({
        id: FILE_ID,
        name: "sheet.pdf",
        keptAs: "document",
        isRemoved: false,
      }),
      expect.objectContaining({ id: PHOTO_ID, caption: "Lobby", keptAs: "photo", isRemoved: true }),
    ]);
  });

  it("links a document through its own link and a photo through a signed link, auditing the share", async () => {
    const document = make({ file: DOCUMENT_FILE });
    expect(await document.service.fileLink(REQUEST_ID, FILE_ID, staffPrincipal(["HT"]))).toEqual(
      LINK,
    );
    expect(document.documents.mintLink).toHaveBeenCalledWith(
      DOCUMENT_ID,
      { ownerType: "hotel_info_request", ownerId: REQUEST_ID },
      expect.any(String),
    );
    expect(document.audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: "share", entityId: FILE_ID }),
    );
    const photo = make({ file: PHOTO_FILE });
    expect(await photo.service.fileLink(REQUEST_ID, PHOTO_ID, staffPrincipal(["HT"]))).toEqual(
      PHOTO_LINK,
    );
    expect(photo.media.ownedDownloadUrl).toHaveBeenCalledWith(
      MEDIA_ID,
      "hotel_info_request",
      REQUEST_ID,
    );
  });

  it("links a file a merge filed on the hotel as the hotel's, since the request no longer owns it", async () => {
    const adoptedAt = new Date("2026-12-02T10:00:00.000Z");
    const document = make({ hotelId: HOTEL_ID, file: { ...DOCUMENT_FILE, adoptedAt } });
    await document.service.fileLink(REQUEST_ID, FILE_ID, staffPrincipal(["HT"]));
    const owner = { ownerType: "hotel", ownerId: HOTEL_ID };
    expect(document.documents.mintLink).toHaveBeenCalledWith(DOCUMENT_ID, owner, expect.anything());
    const photo = make({ hotelId: HOTEL_ID, file: { ...PHOTO_FILE, adoptedAt } });
    await photo.service.fileLink(REQUEST_ID, PHOTO_ID, staffPrincipal(["HT"]));
    expect(photo.media.ownedDownloadUrl).toHaveBeenCalledWith(MEDIA_ID, "hotel", HOTEL_ID);
  });

  it("refuses a file link to SM with 403 and a file the request lacks with 404", async () => {
    const refused = make({ file: DOCUMENT_FILE });
    await expect(
      refused.service.fileLink(REQUEST_ID, FILE_ID, staffPrincipal(["SM"])),
    ).rejects.toMatchObject({
      code: "forbidden",
    });
    expect(refused.submissions.findFile).not.toHaveBeenCalled();
    const absent = make({ file: null });
    await expect(
      absent.service.fileLink(REQUEST_ID, FILE_ID, staffPrincipal(["HT"])),
    ).rejects.toMatchObject({
      code: "not_found",
    });
    expect(absent.audit.record).not.toHaveBeenCalled();
  });
});
