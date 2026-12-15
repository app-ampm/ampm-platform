import { Injectable } from "@nestjs/common";
import {
  errors,
  HOTEL_FORM_FILE_ERRORS,
  HOTEL_FORM_FILE_SLOT_RULES,
  hotelFormSlotMaxBytes,
  type ContentKind,
  type DocumentType,
  type HotelFormFileView,
} from "@ampm/core";

import { UploadRefusedError } from "../../../common/upload-refusal.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { AuditService } from "../../../policy/audit.service.js";
import { DocumentsService } from "../../documents/documents.service.js";
import { MediaIntakeService } from "../../media/media-intake.service.js";
import { MediaService } from "../../media/media.service.js";
import { refreshFactSheetCompleteness } from "./hotel-form-file-completeness.js";
import { fileStorageKey, fileViewOf } from "./hotel-form-file-views.js";
import { HOTEL_FORM_FILE_ENTITY } from "./hotel-form-files.service.js";
import {
  HotelFormFilesRepository,
  type FileRow,
  type StoredFindings,
} from "./hotel-form-files.repository.js";
import { requireOpenSession } from "./hotel-form-open-session.js";
import { HotelFormSectionsRepository } from "./hotel-form-sections.repository.js";
import { HotelFormSessionsRepository } from "./hotel-form-sessions.repository.js";
import type { FormSession } from "./hotel-form-sessions.service.js";
import { inForm, isEditableStatus, readOnlyRefusal } from "./hotel-form-submission-state.js";
import { HotelFormSubmissionsRepository } from "./hotel-form-submissions.repository.js";

/** Reads the request's body, refusing more than `limitBytes` (the route's bounded read). */
export type ReadFileBody = (limitBytes: number) => Promise<Buffer>;

/** What a kept file's attach step records: what its checks found, by its kind and what keeps it. */
interface Kept {
  readonly kind: ContentKind;
  readonly sha256: string;
  readonly sizeBytes: number;
  readonly keptBy: StoredFindings["kept"];
}

/** Marks the file kept in the transaction that keeps its bytes. */
type Attach = (kept: Kept, tx: Prisma.TransactionClient) => Promise<void>;

/**
 * `POST /hotel-form/files/:fileId/content` (D-197 §3; plan §4.5 "Check and store"): the bytes of a
 * registered file. One send at a time holds the file (a claim, taken over only once stale), and the claim
 * records where the bytes will be kept before any is written, so the sweep can remove what a cut-off send
 * left. The body must be exactly the size registered. A document is checked, scanned and kept as a
 * request-owned document; a photo is checked, scanned, stripped and kept as a request-owned photo with
 * its renditions (MediaIntakeService). The file is then marked kept in the same transaction as what keeps
 * it, under the request's lock with the session checked again, retiring the file it replaces and bringing
 * the fact sheet section's completeness up to date. A file the checks refuse is marked rejected with its
 * reason; any other failure gives the claim back, so the page may send it again.
 */
@Injectable()
export class HotelFormFileContent {
  constructor(
    private readonly files: HotelFormFilesRepository,
    private readonly sections: HotelFormSectionsRepository,
    private readonly submissions: HotelFormSubmissionsRepository,
    private readonly sessions: HotelFormSessionsRepository,
    private readonly documents: DocumentsService,
    private readonly photos: MediaIntakeService,
    private readonly media: MediaService,
    private readonly audit: AuditService,
  ) {}

  async send(
    session: FormSession,
    fileId: string,
    readBody: ReadFileBody,
    now: Date = new Date(),
  ): Promise<HotelFormFileView> {
    if (session.state !== "ready") {
      throw readOnlyRefusal(await this.submissions.find(session.requestId));
    }
    const file = await this.claim(session.requestId, fileId, now);
    try {
      const bytes = await readBody(file.declaredSizeBytes);
      if (bytes.length !== file.declaredSizeBytes) {
        const message = HOTEL_FORM_FILE_ERRORS.sizeMismatch;
        throw errors.validation([{ path: "file", message }], message);
      }
      await this.keep(session, file, bytes, now);
    } catch (error) {
      if (error instanceof UploadRefusedError) await this.files.markRejected(fileId, error.reason);
      else await this.files.releaseContent(fileId);
      throw error;
    }
    return this.viewOf(session, fileId);
  }

  /** Claims the file's one send, or refuses: 404 absent, 409 not waiting, 409 already being sent. */
  private async claim(requestId: string, fileId: string, now: Date): Promise<FileRow> {
    const file = await this.files.find(fileId, requestId);
    if (file === null || file.status === "removed" || file.status === "expired") {
      throw errors.notFound();
    }
    const isWaiting = file.status === "registered" && file.registeredUntil > now;
    if (!isWaiting) throw errors.conflict(HOTEL_FORM_FILE_ERRORS.notWaiting);
    const key = fileStorageKey(requestId, fileId);
    if (!(await this.files.claimContent(fileId, requestId, key, now))) {
      throw errors.conflict(HOTEL_FORM_FILE_ERRORS.sending);
    }
    return file;
  }

  /** Keeps the bytes as their slot keeps them, marking the file kept in the same transaction. */
  private async keep(session: FormSession, file: FileRow, bytes: Buffer, now: Date): Promise<void> {
    const keptAs = HOTEL_FORM_FILE_SLOT_RULES[file.slot].keptAs;
    const attach: Attach = (kept, tx) => this.markKept(session, file, kept, now, tx);
    if (keptAs.kind === "photo") await this.keepPhoto(file, bytes, attach);
    else await this.keepDocument(file, keptAs.documentType, bytes, attach);
  }

  private async keepPhoto(file: FileRow, bytes: Buffer, attach: Attach): Promise<void> {
    const input = {
      requestId: file.requestId,
      intakeFileId: file.id,
      bytes,
      capBytes: hotelFormSlotMaxBytes(file.slot),
      storageKey: fileStorageKey(file.requestId, file.id),
    };
    await this.photos.storePhoto(input, (photo, tx) => {
      const keptBy = { mediaId: photo.asset.id };
      const kept = { kind: photo.kind, sha256: photo.sha256, sizeBytes: photo.kept.length, keptBy };
      return attach(kept, tx);
    });
  }

  private async keepDocument(
    file: FileRow,
    documentType: DocumentType,
    bytes: Buffer,
    attach: Attach,
  ): Promise<void> {
    const input = {
      owner: { ownerType: "hotel_info_request", ownerId: file.requestId },
      accountId: null,
      projectId: null,
      documentType,
      title: file.originalName,
      bytes,
      previousVersionId: null,
      intakeFileId: file.id,
      storageKey: fileStorageKey(file.requestId, file.id),
    };
    await this.documents.store(input, null, (document, tx, { kind, checksum, sizeBytes }) =>
      attach({ kind, sha256: checksum, sizeBytes, keptBy: { documentId: document.id } }, tx),
    );
  }

  /**
   * Marks the file kept, under the request's lock with the session checked again and the request still
   * editable; retires the file it replaces and refreshes the fact sheet section. Any refusal here rolls
   * the keeping back, and the store then removes the bytes it wrote.
   */
  private async markKept(
    session: FormSession,
    file: FileRow,
    kept: Kept,
    now: Date,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const request = inForm(await this.submissions.lock(file.requestId, tx));
    await requireOpenSession(this.sessions, session, tx);
    if (!isEditableStatus(request.status)) throw readOnlyRefusal(request);
    const findings = {
      detectedType: kept.kind,
      sizeBytes: kept.sizeBytes,
      sha256: kept.sha256,
      kept: kept.keptBy,
    };
    if (!(await this.files.markStored(file.id, findings, now, tx))) {
      throw errors.conflict(HOTEL_FORM_FILE_ERRORS.notWaiting);
    }
    if (file.replacesFileId !== null) {
      await this.files.markRemoved(file.replacesFileId, file.requestId, session.personId, now, tx);
    }
    if (file.slot === "fact_sheet") {
      const stores = { files: this.files, sections: this.sections };
      await refreshFactSheetCompleteness(stores, file.requestId, tx);
    }
    await this.auditKept(file, kept, tx);
  }

  private async auditKept(file: FileRow, kept: Kept, tx: Prisma.TransactionClient): Promise<void> {
    const after = {
      id: file.id,
      requestId: file.requestId,
      slot: file.slot,
      status: "stored",
      kind: kept.kind,
      sizeBytes: kept.sizeBytes,
      replacesFileId: file.replacesFileId,
    };
    await this.audit.record(
      { action: "update", entityType: HOTEL_FORM_FILE_ENTITY, entityId: file.id, after },
      tx,
    );
  }

  /** The file as the page sees it now, with its thumbnail when it is a kept photo. */
  private async viewOf(session: FormSession, fileId: string): Promise<HotelFormFileView> {
    const row = await this.files.find(fileId, session.requestId);
    if (row === null) throw errors.notFound();
    const mediaIds = row.mediaId === null ? [] : [row.mediaId];
    const thumbnails = await this.media.ownedThumbnailUrls(
      "hotel_info_request",
      session.requestId,
      mediaIds,
    );
    return fileViewOf(row, session.personId, thumbnails.get(row.mediaId ?? "") ?? null);
  }
}
