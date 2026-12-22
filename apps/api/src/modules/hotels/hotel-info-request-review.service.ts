import { Injectable } from "@nestjs/common";
import {
  errors,
  type HotelInfoRequestChangesRequest,
  type HotelInfoRequestDetail,
  type HotelInfoRequestEventType,
  type HotelInfoRequestRejectRequest,
  type HotelInfoRequestReopenRequest,
  type HotelInfoRequestStatus,
} from "@ampm/core";
import { canTransition } from "@ampm/policy";

import type { Prisma } from "../../generated/prisma/client.js";
import { type Principal, staffId, toPolicyPrincipal } from "../../policy/principal.types.js";
import {
  HotelInfoRequestJournal,
  type RequestEventDetail,
  staffActor,
} from "./hotel-info-request-journal.js";
import { emailHotelName, HotelInfoRequestMailer } from "./hotel-info-request-mailer.js";
import { HotelInfoRequestReader, NO_SUCH_REQUEST } from "./hotel-info-request-reader.js";
import { HotelInfoRequestsRepository, type RequestRow } from "./hotel-info-requests.repository.js";

const MACHINE = "hotel_info_request";
const CHANGED = "This request changed meanwhile: reload it and try again";

/** One review move: its target status, the statuses it is allowed from, what it writes, and its history. */
interface MoveSpec {
  readonly from: readonly HotelInfoRequestStatus[];
  readonly to: HotelInfoRequestStatus;
  readonly eventType: HotelInfoRequestEventType;
  /** The 409 message when the request is not at a status this move is allowed from. */
  readonly refuse: (status: HotelInfoRequestStatus) => string;
  /** The columns to write besides the status, at the move's time. */
  readonly columns: (at: Date) => Prisma.HotelInfoRequestUncheckedUpdateManyInput;
  readonly detail?: RequestEventDetail;
  /** A further check under the lock before the write, answering the link's new expiry when it sets one. */
  readonly prepare?: (
    row: RequestRow,
    at: Date,
    tx: Prisma.TransactionClient,
  ) => Promise<Date | null>;
  /** Run after the move commits, best-effort: notifying the hotel that changes were requested. */
  readonly afterCommit?: (row: RequestRow) => Promise<void>;
}

/** A move about to be written: the row as locked, when, and the link's new expiry if it takes one. */
interface MoveWrite {
  readonly current: RequestRow;
  readonly spec: MoveSpec;
  readonly principal: Principal;
  readonly at: Date;
  readonly expiresAt: Date | null;
}

/**
 * The read-only staff review's status moves (plan §4.6; permission-matrix §7 "Hotel information request"):
 * claim and release, request changes, reject, and reopen. Each is the §7 transition checked by
 * `@ampm/policy`, written only while the request still holds the status it was read on, with its history
 * event and audit, all under the request's row lock in one transaction (as the revoke is). The status a
 * move is allowed from is checked here (the matrix shares a target between request-changes and reopen);
 * `@ampm/policy` then checks the caller's role. Merging a request and its richer read payload are later
 * slices: this service only moves the request and records the move.
 */
@Injectable()
export class HotelInfoRequestReviewService {
  constructor(
    private readonly repo: HotelInfoRequestsRepository,
    private readonly journal: HotelInfoRequestJournal,
    private readonly reader: HotelInfoRequestReader,
    private readonly mailer: HotelInfoRequestMailer,
  ) {}

  /** `POST …/:id/claim`: submitted → in_review, naming the reviewer. */
  claim(id: string, principal: Principal): Promise<HotelInfoRequestDetail> {
    return this.move(id, principal, {
      from: ["submitted"],
      to: "in_review",
      eventType: "claimed",
      refuse: (status) => `A ${status} request is not waiting to be reviewed`,
      columns: (at) => ({ reviewerUserId: staffId(principal), reviewStartedAt: at }),
    });
  }

  /** `POST …/:id/release`: in_review → submitted, handing it back and clearing the reviewer. */
  release(id: string, principal: Principal): Promise<HotelInfoRequestDetail> {
    return this.move(id, principal, {
      from: ["in_review"],
      to: "submitted",
      eventType: "released",
      refuse: () => "Only a request in review can be released",
      columns: () => ({ reviewerUserId: null, reviewStartedAt: null }),
    });
  }

  /**
   * `POST …/:id/request-changes`: submitted | in_review → changes_requested, which unlocks the draft. The
   * hotel is emailed, so the link it has must open the form: it gets its usual days from now (D-280).
   */
  requestChanges(
    id: string,
    body: HotelInfoRequestChangesRequest,
    principal: Principal,
  ): Promise<HotelInfoRequestDetail> {
    return this.move(id, principal, {
      from: ["submitted", "in_review"],
      to: "changes_requested",
      eventType: "changes_requested",
      refuse: (status) => `A ${status} request cannot be sent back for changes`,
      columns: (at) => ({ changesRequestedAt: at, changesRequestedNote: body.note }),
      prepare: (row, at, tx) => this.reader.handedBackExpiry("requestChanges", row, at, tx),
      afterCommit: (row) => this.notifyChangesRequested(row),
    });
  }

  /** `POST …/:id/reject`: submitted | in_review → rejected, with an internal reason. */
  reject(
    id: string,
    body: HotelInfoRequestRejectRequest,
    principal: Principal,
  ): Promise<HotelInfoRequestDetail> {
    return this.move(id, principal, {
      from: ["submitted", "in_review"],
      to: "rejected",
      eventType: "rejected",
      refuse: (status) => `A ${status} request cannot be rejected`,
      columns: (at) => ({ rejectedAt: at, rejectReason: body.reason }),
    });
  }

  /**
   * `POST …/:id/reopen`: merged → changes_requested, refused while another request is live for the hotel.
   * The hotel is emailed as for request-changes, reads the reviewer's note in the form, and its link works
   * again (D-279). Without a note the last round's is cleared: it asks for changes already made.
   */
  reopen(
    id: string,
    body: HotelInfoRequestReopenRequest,
    principal: Principal,
  ): Promise<HotelInfoRequestDetail> {
    return this.move(id, principal, {
      from: ["merged"],
      to: "changes_requested",
      eventType: "reopened",
      refuse: (status) => `Only a merged request can be reopened, not a ${status} one`,
      columns: (at) => ({
        changesRequestedAt: at,
        changesRequestedNote: body.note || null,
        statusOnlyUntil: null,
      }),
      prepare: async (row, at, tx) => {
        await this.oneLiveRequest(row, tx);
        return this.reader.handedBackExpiry("reopen", row, at, tx);
      },
      afterCommit: (row) => this.notifyChangesRequested(row),
    });
  }

  /** The one-live-request rule: reopening makes the request live again, so no other may already be. */
  private async oneLiveRequest(row: RequestRow, tx: Prisma.TransactionClient): Promise<void> {
    if (row.hotelId === null) return;
    const live = await this.repo.findLiveForHotel(row.hotelId, tx);
    if (live && live.id !== row.id) {
      throw errors.conflict(`${live.reference} is already live for this hotel`);
    }
  }

  /**
   * Tells the hotel changes were asked for (plan §4.6), best-effort after the move committed: a
   * notify-only email with the reference and the hotel's name, never the review's note. Never throws.
   */
  private async notifyChangesRequested(row: RequestRow): Promise<void> {
    await this.mailer.sendChangesRequested({
      requestId: row.id,
      isTest: row.isTest,
      recipientEmail: row.recipientEmail,
      reference: row.reference,
      hotelName: emailHotelName(row),
    });
  }

  private async move(
    id: string,
    principal: Principal,
    spec: MoveSpec,
  ): Promise<HotelInfoRequestDetail> {
    const caller = toPolicyPrincipal(principal);
    let moved: RequestRow | undefined;
    await this.repo.transaction(async (tx) => {
      const current = await this.repo.lockById(id, tx);
      if (!current) throw errors.notFound(NO_SUCH_REQUEST);
      if (!spec.from.includes(current.status)) throw errors.conflict(spec.refuse(current.status));
      if (!canTransition(caller, MACHINE, current.status, spec.to)) {
        throw errors.forbidden("You cannot make this change");
      }
      const at = new Date();
      const expiresAt = (await spec.prepare?.(current, at, tx)) ?? null;
      await this.write({ current, spec, principal, at, expiresAt }, tx);
      moved = current;
    });
    if (spec.afterCommit && moved) await spec.afterCommit(moved);
    return this.reader.detail(id, principal);
  }

  private async write(
    { current, spec, principal, at, expiresAt }: MoveWrite,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const written = await this.repo.updateIf(
      current.id,
      { statuses: [current.status] },
      {
        status: spec.to,
        ...spec.columns(at),
        ...(expiresAt === null ? {} : { expiresAt }),
        updatedBy: staffId(principal),
      },
      tx,
    );
    if (written !== 1) throw errors.conflict(CHANGED);
    const event = { requestId: current.id, actor: staffActor(principal), at };
    const detail = spec.detail === undefined ? {} : { detail: spec.detail };
    await this.journal.event({ ...event, eventType: spec.eventType, ...detail }, tx);
    if (expiresAt !== null) {
      const extended = { from: current.expiresAt.toISOString(), to: expiresAt.toISOString() };
      await this.journal.event({ ...event, eventType: "expiry_extended", detail: extended }, tx);
    }
    const before = { status: current.status };
    const after = {
      status: spec.to,
      ...(expiresAt === null ? {} : { expiresAt: expiresAt.toISOString() }),
    };
    await this.journal.record(current.id, { action: "update", before, after }, tx);
  }
}
