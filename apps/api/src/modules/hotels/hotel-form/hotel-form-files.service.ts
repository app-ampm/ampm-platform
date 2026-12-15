import { Inject, Injectable } from "@nestjs/common";
import {
  AppError,
  errors,
  HOTEL_FORM_FILE_ERRORS,
  HOTEL_FORM_FILE_SLOT_RULES,
  type HotelFormFileRegistration,
  type HotelFormFileRemoved,
  type HotelFormFileUpdateRequest,
  type HotelFormFileView,
} from "@ampm/core";

import { ENV, type Env } from "../../../env.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { AuditService } from "../../../policy/audit.service.js";
import { ConfigService } from "../../admin/config/config.service.js";
import { DiskSpaceProbe } from "../../admin/disk-check/disk-space.probe.js";
import { HotelFormFileBudgetsRepository } from "./hotel-form-file-budgets.repository.js";
import { refreshFactSheetCompleteness } from "./hotel-form-file-completeness.js";
import {
  isRepeatedRegistration,
  registerRefusal,
  removalRefusal,
} from "./hotel-form-file-rules.js";
import { fileViewOf } from "./hotel-form-file-views.js";
import { HotelFormFilesRepository, type FileRow } from "./hotel-form-files.repository.js";
import { HotelFormLimits } from "./hotel-form-limits.js";
import { requireOpenSession } from "./hotel-form-open-session.js";
import { HotelFormSectionsRepository } from "./hotel-form-sections.repository.js";
import { HotelFormSessionsRepository } from "./hotel-form-sessions.repository.js";
import type { FormSession } from "./hotel-form-sessions.service.js";
import { inForm, isEditableStatus, readOnlyRefusal } from "./hotel-form-submission-state.js";
import { HotelFormSubmissionsRepository } from "./hotel-form-submissions.repository.js";

/** The audit entity of a request's file (D-197 §1). */
export const HOTEL_FORM_FILE_ENTITY = "hotel_info_request_file";

const GIB = 1024 * 1024 * 1024;
const MINUTE_MS = 60_000;

/**
 * A request's files as its people manage them (D-197 §2, §3; plan §4.5): a file is registered first, with
 * its slot, row, name and size, which holds its place for the configured minutes, then its bytes are sent
 * (HotelFormFileContent). Every change runs under the request's lock, once the session is checked again,
 * while the request is still editable, within the session's write window, and is audited as guest_token.
 * A register is refused while the server's free space is under the disk guard's floor, before anything is
 * reserved. Removing keeps the bytes: a file only leaves the form.
 */
@Injectable()
export class HotelFormFiles {
  constructor(
    private readonly files: HotelFormFilesRepository,
    private readonly budgets: HotelFormFileBudgetsRepository,
    private readonly sections: HotelFormSectionsRepository,
    private readonly submissions: HotelFormSubmissionsRepository,
    private readonly sessions: HotelFormSessionsRepository,
    private readonly limits: HotelFormLimits,
    private readonly config: ConfigService,
    private readonly disk: DiskSpaceProbe,
    private readonly audit: AuditService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** `POST /hotel-form/files`: registers a file the page is about to send. */
  async register(
    session: FormSession,
    registration: HotelFormFileRegistration,
    now: Date = new Date(),
  ): Promise<HotelFormFileView> {
    await this.allowWrite(session);
    await this.requireSpace(registration.sizeBytes);
    const limits = await this.config.get("hotel_form.upload_limits");
    const row = await this.locked(session, async (tx) => {
      const earlier = await this.earlierRegistration(session, registration, tx);
      if (earlier) return earlier;
      await this.requireReplaceable(session.requestId, registration, tx);
      const check = {
        registration,
        usage: await this.budgets.usage(session.requestId, session.personId, now, tx),
        slotCount: await this.budgets.countInSlot(
          session.requestId,
          registration.slot,
          registration.rowId,
          now,
          tx,
        ),
        limits,
        now,
      };
      const refusal = registerRefusal(check);
      if (refusal) throw refusal;
      const registeredUntil = new Date(now.getTime() + limits.registrationMinutes * MINUTE_MS);
      const created = await this.files.create(
        { requestId: session.requestId, registration, personId: session.personId, registeredUntil },
        tx,
      );
      await this.recordAudit("create", created, tx);
      return created;
    });
    return fileViewOf(row, session.personId, null);
  }

  /** The file a repeated register made already; 409 idTaken when the id is taken by anything else. */
  private async earlierRegistration(
    session: FormSession,
    registration: HotelFormFileRegistration,
    tx: Prisma.TransactionClient,
  ): Promise<FileRow | null> {
    const earlier = await this.files.find(registration.id, session.requestId, tx);
    if (earlier && isRepeatedRegistration(earlier, registration, session.personId)) return earlier;
    if (earlier || (await this.files.exists(registration.id, tx))) {
      throw errors.conflict(HOTEL_FORM_FILE_ERRORS.idTaken);
    }
    return null;
  }

  /** `PATCH /hotel-form/files/:fileId`: a kept file's caption, or a row's photo moved to another row. */
  async update(
    session: FormSession,
    fileId: string,
    change: HotelFormFileUpdateRequest,
    now: Date = new Date(),
  ): Promise<HotelFormFileView> {
    await this.allowWrite(session);
    const row = await this.locked(session, async (tx) => {
      const file = await this.keptFile(fileId, session.requestId, tx);
      if (change.rowId !== undefined && change.rowId !== file.rowId) {
        await this.requireRoomInRow(file, change.rowId, now, tx);
      }
      await this.files.updateKept(fileId, session.requestId, change, tx);
      const updated = await this.files.find(fileId, session.requestId, tx);
      if (updated === null) throw errors.notFound();
      await this.recordAudit("update", updated, tx);
      return updated;
    });
    return fileViewOf(row, session.personId, null);
  }

  /** `DELETE /hotel-form/files/:fileId`: the file leaves the form; its bytes are kept. */
  async remove(
    session: FormSession,
    fileId: string,
    now: Date = new Date(),
  ): Promise<HotelFormFileRemoved> {
    await this.allowWrite(session);
    const limits = await this.config.get("hotel_form.upload_limits");
    await this.locked(session, async (tx) => {
      const file = await this.keptFile(fileId, session.requestId, tx);
      const usage = await this.budgets.usage(session.requestId, session.personId, now, tx);
      const refusal = removalRefusal(usage, limits, now);
      if (refusal) throw refusal;
      await this.files.markRemoved(fileId, session.requestId, session.personId, now, tx);
      if (file.slot === "fact_sheet") {
        const stores = { files: this.files, sections: this.sections };
        await refreshFactSheetCompleteness(stores, session.requestId, tx);
      }
      await this.recordAudit("delete", file, tx);
    });
    return { id: fileId, removed: true };
  }

  /** The session's write window, after a read-only state is refused. */
  private async allowWrite(session: FormSession): Promise<void> {
    if (session.state !== "ready") {
      throw readOnlyRefusal(await this.submissions.find(session.requestId));
    }
    await this.limits.allowWrite("files", session.challengeId);
  }

  /** `work` under the request's lock, once the session is open and the request still editable. */
  private locked<T>(
    session: FormSession,
    work: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.files.transaction(async (tx) => {
      const request = inForm(await this.submissions.lock(session.requestId, tx));
      await requireOpenSession(this.sessions, session, tx);
      if (!isEditableStatus(request.status)) throw readOnlyRefusal(request);
      return work(tx);
    });
  }

  /** 503 `noSpace` while the file would leave the server under the disk guard's floor (D-197 §2). */
  private async requireSpace(sizeBytes: number): Promise<void> {
    const { floorGiB } = await this.config.get("storage.disk_guard");
    const { freeBytes } = await this.disk.measure(this.env.STORAGE_LOCAL_DIR);
    if (freeBytes - sizeBytes < floorGiB * GIB) {
      throw errors.unavailable(HOTEL_FORM_FILE_ERRORS.noSpace);
    }
  }

  /** A replacement names a kept file of the same slot and row of this request: else 404. */
  private async requireReplaceable(
    requestId: string,
    registration: HotelFormFileRegistration,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    if (registration.replacesFileId === null) return;
    const replaced = await this.files.find(registration.replacesFileId, requestId, tx);
    const isSamePlace =
      replaced?.status === "stored" &&
      replaced.slot === registration.slot &&
      replaced.rowId === registration.rowId;
    if (!isSamePlace) {
      const message = HOTEL_FORM_FILE_ERRORS.nothingToReplace;
      throw new AppError("not_found", message, [{ path: "replacesFileId", message }]);
    }
  }

  /** A kept file of the request: 404 when absent, 409 `notKept` when it is not kept. */
  private async keptFile(
    fileId: string,
    requestId: string,
    tx: Prisma.TransactionClient,
  ): Promise<FileRow> {
    const file = await this.files.find(fileId, requestId, tx);
    if (file === null || file.status === "removed" || file.status === "expired") {
      throw errors.notFound();
    }
    if (file.status !== "stored") throw errors.conflict(HOTEL_FORM_FILE_ERRORS.notKept);
    return file;
  }

  /** A row's photo moves only within its slot, to a row with room: else 400 or 409 `slotFull`. */
  private async requireRoomInRow(
    file: FileRow,
    rowId: string,
    now: Date,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    if (!HOTEL_FORM_FILE_SLOT_RULES[file.slot].perRow) {
      const message = "Only a room's or a venue's photos belong to a row";
      throw errors.validation([{ path: "rowId", message }], message);
    }
    const inRow = await this.budgets.countInSlot(file.requestId, file.slot, rowId, now, tx);
    if (inRow >= HOTEL_FORM_FILE_SLOT_RULES[file.slot].maxLive) {
      throw errors.conflict(HOTEL_FORM_FILE_ERRORS.slotFull);
    }
  }

  private async recordAudit(
    action: "create" | "update" | "delete",
    file: FileRow,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await this.audit.record(
      {
        action,
        entityType: HOTEL_FORM_FILE_ENTITY,
        entityId: file.id,
        after: {
          id: file.id,
          requestId: file.requestId,
          slot: file.slot,
          rowId: file.rowId,
          status: action === "delete" ? "removed" : file.status,
          declaredSizeBytes: file.declaredSizeBytes,
          replacesFileId: file.replacesFileId,
          hasCaption: file.caption !== null,
        },
      },
      tx,
    );
  }
}
