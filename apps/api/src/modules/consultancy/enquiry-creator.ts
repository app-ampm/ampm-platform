import { Injectable } from "@nestjs/common";
import type { HotelEnquiryCreateRequest } from "@ampm/core";

import { moneyToDecimalString } from "../../common/money.js";
import { PrismaService } from "../../db/prisma.service.js";
import { Prisma } from "../../generated/prisma/client.js";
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
  /** The client user the enquiry is for (`requested_by_user_id`). */
  readonly requesterId: string;
  /** Who submitted it: the requester, or the member of staff raising it on their behalf. */
  readonly actorId: string;
  readonly request: HotelEnquiryCreateRequest;
  /** A client-visible line on the `submitted` event, e.g. "Raised from live chat"; null for a client's own. */
  readonly summary: string | null;
}

/** The enquiry submitted, or the account's open one for that hotel that made a second needless. */
export interface SubmittedEnquiry {
  readonly row: EnquiryRow;
  readonly existing: boolean;
}

/**
 * Submits a hotel-assistance enquiry, whoever raises it (CP-07; staff from live chat, D-225): one open
 * enquiry per account and hotel (AC-26), so an open one is returned rather than a second made, and a
 * concurrent double-submit (the partial unique index) re-reads the one the racing request created. A new
 * enquiry is written with its `submitted` event in one transaction, then the Hotel team is told (D-203).
 * The caller has decided who may raise it and for whom.
 */
@Injectable()
export class EnquiryCreator {
  constructor(
    private readonly enquiries: EnquiriesRepository,
    private readonly events: EnquiryEventsRepository,
    private readonly notices: EnquiryNotices,
    private readonly prisma: PrismaService,
  ) {}

  async submit(submission: EnquirySubmission): Promise<SubmittedEnquiry> {
    const { accountId, request } = submission;
    const open = await this.enquiries.findOpenForAccountHotel(accountId, request.hotelId);
    if (open) return { row: open, existing: true };
    try {
      const row = await this.create(submission);
      await this.notices.submitted(row.id);
      return { row, existing: false };
    } catch (error) {
      if (!isOpenEnquiryConflict(error)) throw error;
      const raced = await this.enquiries.findOpenForAccountHotel(accountId, request.hotelId);
      if (!raced) throw error;
      return { row: raced, existing: true };
    }
  }

  private async create(submission: EnquirySubmission): Promise<EnquiryRow> {
    const { actorId, summary } = submission;
    return this.prisma.$transaction(async (tx) => {
      const row = await this.enquiries.create(buildEnquiryWrite(submission), actorId, tx);
      const event = { enquiryId: row.id, eventType: "submitted" as const, occurredAt: new Date() };
      await this.events.create(
        { ...event, userId: actorId, summary, internalOnly: false, documentId: null },
        actorId,
        tx,
      );
      return row;
    });
  }
}

/** The one-open-enquiry-per-account+hotel partial unique index was violated (a concurrent double-submit). */
function isOpenEnquiryConflict(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

function buildEnquiryWrite({
  accountId,
  requesterId,
  request,
}: EnquirySubmission): EnquiryWriteData {
  return {
    accountId,
    hotelId: request.hotelId,
    requestedByUserId: requesterId,
    status: "submitted",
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
    submittedAt: new Date(),
  };
}
