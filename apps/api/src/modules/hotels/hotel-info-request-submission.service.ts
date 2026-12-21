import { Injectable } from "@nestjs/common";
import {
  errors,
  hotelFormRevisionAnswers,
  hotelFormRevisionFiles,
  type DocumentLinkView,
  type HotelInfoRequestSubmissionFile,
  type HotelInfoRequestSubmissionView,
} from "@ampm/core";

import { AuditService } from "../../policy/audit.service.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { DocumentsService } from "../documents/documents.service.js";
import { MediaService } from "../media/media.service.js";
import { readsFullInfoRequests } from "./hotel-audience.js";
import { NO_SUCH_REQUEST } from "./hotel-info-request-reader.js";
import { removalRequestedAtOf } from "./hotel-info-request-removal.js";
import {
  HotelInfoRequestSubmissionRepository,
  type SubmissionData,
  type SubmissionFileLinkRow,
  type SubmissionFileRow,
} from "./hotel-info-request-submission.repository.js";
import { HotelInfoRequestsRepository } from "./hotel-info-requests.repository.js";

/** A request that has not been submitted has no submission to read. */
export const NO_SUBMISSION_YET = "This request has no submission yet";
/** The submission is RESTRICTED-CONTACT: only a holder of the full view may read it. */
export const SUBMISSION_FORBIDDEN =
  "The submission is open to the Super Admin and the Hotel team only";

/** Whose a request's file is: the request's (D-197 §3), or the hotel's once a merge filed it there. */
interface FileOwner {
  readonly ownerType: "hotel_info_request" | "hotel";
  readonly ownerId: string;
}

function ownerOf(
  request: { readonly id: string; readonly hotelId: string | null },
  file: SubmissionFileLinkRow,
): FileOwner {
  return file.adoptedAt !== null && request.hotelId !== null
    ? { ownerType: "hotel", ownerId: request.hotelId }
    : { ownerType: "hotel_info_request", ownerId: request.id };
}

/**
 * Reads a submitted request for the staff review (plan §4.6, TW-100, Slice 8b): the read-only submission,
 * in one model for the audience that may see it, with the files its revision lists (D-197 §3). The
 * request must exist (else 404, as the detail answers), the caller must hold the full view (else 403,
 * because the submission is RESTRICTED-CONTACT), and the request must have a submission (else 404). A
 * file opens through a 15-minute link, audited as a share of the file. The merge is Slice 10; this only
 * reads.
 */
@Injectable()
export class HotelInfoRequestSubmissionService {
  constructor(
    private readonly requests: HotelInfoRequestsRepository,
    private readonly submissions: HotelInfoRequestSubmissionRepository,
    private readonly documents: DocumentsService,
    private readonly media: MediaService,
    private readonly audit: AuditService,
  ) {}

  async read(id: string, principal: Principal): Promise<HotelInfoRequestSubmissionView> {
    const row = await this.requests.findById(id);
    if (row === null) throw errors.notFound(NO_SUCH_REQUEST);
    if (!readsFullInfoRequests(principal)) throw errors.forbidden(SUBMISSION_FORBIDDEN);
    const data = await this.submissions.read(id);
    if (data === null) throw errors.notFound(NO_SUBMISSION_YET);
    return toSubmissionView(id, data);
  }

  /**
   * `POST /hotels-admin/info-requests/:id/files/:fileId/link`: a 15-minute link to a file of the request,
   * kept, since removed, or filed on the hotel by a merge: the document's own link, or a signed link to
   * the photo's original. The same 404 for a file the request does not have.
   */
  async fileLink(id: string, fileId: string, principal: Principal): Promise<DocumentLinkView> {
    const row = await this.requests.findById(id);
    if (row === null) throw errors.notFound(NO_SUCH_REQUEST);
    if (!readsFullInfoRequests(principal)) throw errors.forbidden(SUBMISSION_FORBIDDEN);
    const file = await this.submissions.findFile(id, fileId);
    if (file === null) throw errors.notFound();
    const owner = ownerOf(row, file);
    const link = file.documentId
      ? await this.documents.mintLink(file.documentId, owner, staffId(principal))
      : await this.photoLink(file.mediaId, owner);
    await this.audit.record({
      action: "share",
      entityType: "hotel_info_request_file",
      entityId: fileId,
      after: { requestId: id, expiresAt: link.expiresAt },
    });
    return link;
  }

  private photoLink(mediaId: string | null, owner: FileOwner): Promise<DocumentLinkView> {
    if (mediaId === null) throw errors.notFound();
    return this.media.ownedDownloadUrl(mediaId, owner.ownerType, owner.ownerId);
  }
}

function toSubmissionView(requestId: string, data: SubmissionData): HotelInfoRequestSubmissionView {
  const contributors = data.contributors.map((person) => ({
    id: person.id,
    fullName: person.fullName,
    designation: person.designation,
    mobileChecked: person.phoneVerifiedAt !== null,
    removalRequestedAt: removalRequestedAtOf(person),
  }));
  return {
    requestId,
    revision: data.revision,
    submittedAt: data.submittedAt.toISOString(),
    answers: hotelFormRevisionAnswers.parse(data.answers),
    photoPermission: data.photoPermission,
    mobileChecked: contributors.length > 0 && contributors.every((person) => person.mobileChecked),
    contributors,
    corrections: data.corrections.map((correction) => ({
      id: correction.id,
      message: correction.message,
      createdAt: correction.createdAt.toISOString(),
      handledAt: correction.handledAt === null ? null : correction.handledAt.toISOString(),
    })),
    files: filesOf(data),
  };
}

/** The files the revision lists, as it recorded them, named from their rows; a file gone is left out. */
function filesOf(data: SubmissionData): HotelInfoRequestSubmissionFile[] {
  const rows = new Map<string, SubmissionFileRow>(data.files.map((row) => [row.id, row]));
  return hotelFormRevisionFiles.parse(data.revisionFiles).flatMap((file) => {
    const row = rows.get(file.id);
    if (row === undefined || row.storedAt === null) return [];
    return [
      {
        id: file.id,
        slot: file.slot,
        rowId: file.rowId,
        name: row.originalName,
        caption: file.caption,
        kind: file.kind,
        sizeBytes: file.sizeBytes,
        keptAs: row.mediaId === null ? ("document" as const) : ("photo" as const),
        uploadedBy: row.uploadedBy.fullName,
        storedAt: row.storedAt.toISOString(),
        isRemoved: row.status === "removed",
      },
    ];
  });
}
