import { Injectable } from "@nestjs/common";
import { errors, type HotelEnquiryCreateRequest } from "@ampm/core";

import { moneyToDecimalString } from "../../common/money.js";
import { PrismaService } from "../../db/prisma.service.js";
import { Prisma } from "../../generated/prisma/client.js";
import { EnquiryDraftsRepository, type EnquiryDetailsWrite } from "./enquiry-drafts.repository.js";
import { EnquiryEventsRepository } from "./enquiry-events.repository.js";
import { EnquiryNotices } from "./enquiry-notices.js";
import {
  EnquiriesRepository,
  type EnquiryRow,
  type EnquiryWriteData,
} from "./enquiries.repository.js";

/** Who an enquiry is for and who raised it: the client themself (CP-07), or staff for them (D-225). */
export interface EnquirySubmission {
  readonly accountId: string;
  /** The wedding it is for (D-347), null for none; a draft joins it only as it is sent. */
  readonly projectId: string | null;
  /** The client user the enquiry is for (`requested_by_user_id`). */
  readonly requesterId: string;
  /** Who submitted it: the requester, or the member of staff raising it on their behalf. */
  readonly actorId: string;
  readonly request: HotelEnquiryCreateRequest;
  /** A client-visible line on the `submitted` event, e.g. "Raised from live chat"; null for a client's own. */
  readonly summary: string | null;
  /** The services asked for (CP-07 step 3); left out, a new enquiry has none and a draft keeps its own. */
  readonly services?: readonly string[] | undefined;
  /** Keep it the client's draft rather than send it (W5 slice 5c): no event, no notice yet. */
  readonly asDraft?: boolean | undefined;
}

/** The enquiry submitted, or the account's open one for that hotel that made a second needless. */
export interface SubmittedEnquiry {
  readonly row: EnquiryRow;
  readonly existing: boolean;
}

/**
 * Saves or submits a hotel-assistance enquiry, whoever raises it (CP-07; staff from live chat, D-225): one open
 * enquiry per account and hotel (AC-26), so an open one is returned rather than a second made, and a
 * concurrent double-submit (the partial unique index) re-reads the one the racing request created. A new
 * enquiry is written with its `submitted` event in one transaction, then the Hotel team is told (D-203).
 * The account's own draft for the hotel is rewritten (and sent, unless kept a draft) rather than counted
 * as an open enquiry (W5 slice 5c, D-227). The caller has decided who may raise it and for whom.
 */
@Injectable()
export class EnquiryCreator {
  constructor(
    private readonly enquiries: EnquiriesRepository,
    private readonly events: EnquiryEventsRepository,
    private readonly notices: EnquiryNotices,
    private readonly prisma: PrismaService,
    private readonly drafts: EnquiryDraftsRepository,
  ) {}

  async submit(submission: EnquirySubmission): Promise<SubmittedEnquiry> {
    const { accountId, request } = submission;
    const open = await this.enquiries.findOpenForAccountHotel(accountId, request.hotelId);
    if (open?.status === "draft") return this.rewriteDraft(open, submission);
    if (open) return { row: open, existing: true };
    try {
      const row = await this.create(submission);
      if (!submission.asDraft) await this.notices.submitted(row.id);
      return { row, existing: false };
    } catch (error) {
      if (!isOpenEnquiryConflict(error)) throw error;
      const raced = await this.enquiries.findOpenForAccountHotel(accountId, request.hotelId);
      if (!raced) throw error;
      return { row: raced, existing: true };
    }
  }

  private async create(submission: EnquirySubmission): Promise<EnquiryRow> {
    return this.prisma.$transaction(async (tx) => {
      const row = await this.enquiries.create(
        buildEnquiryWrite(submission),
        submission.actorId,
        tx,
      );
      if (!submission.asDraft) await this.recordSubmitted(row.id, submission, tx);
      return row;
    });
  }

  /**
   * The draft rewritten with this request, and sent unless kept a draft; the event and the notice only
   * when sent. A rewrite that raced the client's own send or discard moves nothing: the open enquiry it
   * became is returned as it stands.
   */
  private async rewriteDraft(draft: EnquiryRow, submission: EnquirySubmission) {
    const send = !submission.asDraft;
    const sent = send ? { projectId: submission.projectId } : null;
    const details = detailsWrite(submission, draft.requestedServices);
    const moved = await this.prisma.$transaction(async (tx) => {
      const count = await this.drafts.rewrite(draft.id, details, sent, submission.actorId, tx);
      if (count > 0 && send) await this.recordSubmitted(draft.id, submission, tx);
      return count;
    });
    const row = moved > 0 ? await this.enquiries.findById(draft.id) : null;
    if (!row) {
      const { accountId, request } = submission;
      const open = await this.enquiries.findOpenForAccountHotel(accountId, request.hotelId);
      if (!open) throw errors.conflict("This draft was discarded");
      return { row: open, existing: true };
    }
    if (send) await this.notices.submitted(row.id);
    return { row, existing: false };
  }

  private async recordSubmitted(
    enquiryId: string,
    { actorId, summary }: EnquirySubmission,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const event = { enquiryId, eventType: "submitted" as const, occurredAt: new Date() };
    await this.events.create(
      { ...event, userId: actorId, summary, internalOnly: false, documentId: null },
      actorId,
      tx,
    );
  }
}

/** The one-open-enquiry-per-account+hotel partial unique index was violated (a concurrent double-submit). */
function isOpenEnquiryConflict(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

/** The request's details as a draft's rewrite sets them; services the request left out keep `kept`. */
function detailsWrite(
  { request, services }: EnquirySubmission,
  kept: readonly string[],
): EnquiryDetailsWrite {
  return {
    dateFrom: new Date(request.dateFrom),
    dateTo: new Date(request.dateTo),
    datesFlexible: request.datesFlexible,
    guestEstimate: request.guestEstimate,
    roomsRequired: request.roomsRequired,
    budgetAmountMin: request.budgetMin ? moneyToDecimalString(request.budgetMin) : null,
    budgetAmountMax: request.budgetMax ? moneyToDecimalString(request.budgetMax) : null,
    budgetCurrency: request.budgetMin?.currency ?? request.budgetMax?.currency ?? "INR",
    functionsSummary: request.functionsSummary,
    contactPreference: request.contactPreference,
    notesClient: request.notesClient,
    requestedServices: services ?? kept,
  };
}

function buildEnquiryWrite(submission: EnquirySubmission): EnquiryWriteData {
  const { accountId, projectId, requesterId, request, asDraft } = submission;
  return {
    accountId,
    projectId: asDraft ? null : projectId,
    hotelId: request.hotelId,
    requestedByUserId: requesterId,
    status: asDraft ? "draft" : "submitted",
    ...detailsWrite(submission, []),
    submittedAt: asDraft ? null : new Date(),
  };
}
