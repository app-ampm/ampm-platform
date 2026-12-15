import { Injectable } from "@nestjs/common";
import {
  errors,
  type HotelInfoRequestChangesRequest,
  type HotelInfoRequestDetail,
  type HotelInfoRequestEventType,
  type HotelInfoRequestRejectRequest,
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
  /** A further check under the lock before the write (the one-live-request rule of a reopen). */
  readonly guard?: (row: RequestRow, tx: Prisma.TransactionClient) => Promise<void>;
  /** Run after the move commits, best-effort: notifying the hotel that changes were requested. */
  readonly afterCommit?: (row: RequestRow) => Promise<void>;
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

  /** `POST …/:id/request-changes`: submitted | in_review → changes_requested, which unlocks the draft. */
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
   * The note of the last request-changes round is cleared: the hotel reads it on the form (HF-07), and a
   * reopen takes no note of its own, so the old one would ask for changes already made.
   */
  reopen(id: string, principal: Principal): Promise<HotelInfoRequestDetail> {
    return this.move(id, principal, {
      from: ["merged"],
      to: "changes_requested",
      eventType: "reopened",
      refuse: (status) => `Only a merged request can be reopened, not a ${status} one`,
      columns: (at) => ({
        changesRequestedAt: at,
        changesRequestedNote: null,
        statusOnlyUntil: null,
      }),
      guard: (row, tx) => this.oneLiveRequest(row, tx),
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
      if (spec.guard) await spec.guard(current, tx);
      await this.write(current, spec, principal, tx);
      moved = current;
    });
    if (spec.afterCommit && moved) await spec.afterCommit(moved);
    return this.reader.detail(id, principal);
  }

  private async write(
    current: RequestRow,
    spec: MoveSpec,
    principal: Principal,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const at = new Date();
    const written = await this.repo.updateIf(
      current.id,
      { statuses: [current.status] },
      { status: spec.to, ...spec.columns(at), updatedBy: staffId(principal) },
      tx,
    );
    if (written !== 1) throw errors.conflict(CHANGED);
    await this.journal.event(
      {
        requestId: current.id,
        eventType: spec.eventType,
        actor: staffActor(principal),
        at,
        ...(spec.detail === undefined ? {} : { detail: spec.detail }),
      },
      tx,
    );
    await this.journal.record(
      current.id,
      { action: "update", before: { status: current.status }, after: { status: spec.to } },
      tx,
    );
  }
}
