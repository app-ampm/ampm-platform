import { Injectable } from "@nestjs/common";
import {
  errors,
  type HotelEnquiryEventCreateRequest,
  type HotelEnquiryEventType,
  type HotelEnquiryEventView,
  type HotelEnquiryStatus,
} from "@ampm/core";

import { AppLogger } from "../../common/logger.service.js";
import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import { recordScope } from "../../db/scoping.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { isInherentlyInternalEvent } from "./enquiries.helpers.js";
import { EnquiriesRepository, type EnquiryRow } from "./enquiries.repository.js";
import { toEnquiryEventView } from "./enquiries.view.js";
import { EnquiryEventsRepository, type EnquiryEventRow } from "./enquiry-events.repository.js";
import { EnquiryNotices } from "./enquiry-notices.js";
import { isTerminalEnquiry } from "./enquiry-status.js";
import { EnquiryTransitionWriter } from "./enquiry-transition-writer.js";

/** The types the system writes itself; one added by hand would be a false record. */
const SYSTEM_EVENTS: ReadonlySet<HotelEnquiryEventType> = new Set(["submitted", "status_change"]);

const WAITING_FOR_HOTEL: HotelEnquiryStatus = "awaiting_hotel";
const HOTEL_REPLIED: HotelEnquiryStatus = "response_received";

interface NewEntry {
  readonly eventType: HotelEnquiryEventType;
  readonly summary: string | null;
  readonly internalOnly: boolean;
}

/**
 * What staff add to an enquiry's timeline by hand (TW-27, D-261). A hotel's reply and a negotiation note
 * are staff-only whatever the request says; what the client may read of a reply is written apart, as a
 * `client_update` in the same transaction, so the hotel's own words never reach them. The client is told
 * once. When the enquiry was waiting for the hotel, telling them of its reply also moves it to
 * `response_received`: a consequence of this permission-checked write, as a shared proposal's move is
 * (EnquiryShareAdvance, D-131), and best-effort like it. A reply kept to staff moves nothing.
 */
@Injectable()
export class EnquiryTimeline {
  constructor(
    private readonly enquiries: EnquiriesRepository,
    private readonly events: EnquiryEventsRepository,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly writer: EnquiryTransitionWriter,
    private readonly notices: EnquiryNotices,
    private readonly logger: AppLogger,
  ) {}

  async add(
    principal: Principal,
    access: Access,
    id: string,
    request: HotelEnquiryEventCreateRequest,
  ): Promise<HotelEnquiryEventView> {
    const enquiry = await this.enquiries.findByIdInScope(
      id,
      recordScope(principal, access.scope).where,
    );
    if (!enquiry) throw errors.notFound();
    assertAddable(enquiry, request);
    const actorId = staffId(principal);
    const [event, forClient] = await this.write(enquiry.id, request, actorId);
    if (forClient) await this.hotelAnswered(enquiry, actorId);
    if (forClient || !event.internalOnly) {
      await this.notices.updated(enquiry.accountId, enquiry.id);
    }
    return toEnquiryEventView(event);
  }

  /** The entry and, for a hotel's reply the client is told of, their own words: both or neither. */
  private async write(
    enquiryId: string,
    request: HotelEnquiryEventCreateRequest,
    actorId: string,
  ): Promise<readonly [EnquiryEventRow, EnquiryEventRow | null]> {
    const { eventType, summary, clientSummary } = request;
    // Fail closed: a type that carries negotiation detail is internal regardless of the flag sent.
    const internalOnly = isInherentlyInternalEvent(eventType) || request.internalOnly;
    return this.prisma.$transaction(async (tx) => {
      const event = await this.append(enquiryId, { eventType, summary, internalOnly }, actorId, tx);
      if (clientSummary === null) return [event, null] as const;
      const words = {
        eventType: "client_update",
        summary: clientSummary,
        internalOnly: false,
      } as const;
      return [event, await this.append(enquiryId, words, actorId, tx)] as const;
    });
  }

  private async append(
    enquiryId: string,
    entry: NewEntry,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<EnquiryEventRow> {
    const event = await this.events.create(
      { enquiryId, ...entry, occurredAt: new Date(), userId: actorId, documentId: null },
      actorId,
      tx,
    );
    await this.audit.record(
      {
        action: "create",
        entityType: "hotel_enquiry_event",
        entityId: event.id,
        after: { enquiryId, eventType: event.eventType, internalOnly: event.internalOnly },
        maskImages: false,
      },
      tx,
    );
    return event;
  }

  /** The client now reads the hotel's answer, so an enquiry waiting for it no longer says it waits. */
  private async hotelAnswered(enquiry: EnquiryRow, actorId: string): Promise<void> {
    if (enquiry.status !== WAITING_FOR_HOTEL) return;
    try {
      await this.writer.write(enquiry, { status: HOTEL_REPLIED }, HOTEL_REPLIED, null, actorId);
    } catch {
      this.logger.warn("consultancy.enquiry.reply_advance_failed", { enquiryId: enquiry.id });
    }
  }
}

/** Only an open enquiry takes an entry, and only of a type staff write by hand. */
function assertAddable(enquiry: EnquiryRow, request: HotelEnquiryEventCreateRequest): void {
  if (isTerminalEnquiry(enquiry.status)) {
    throw errors.conflict(`A ${enquiry.status} enquiry is read-only`);
  }
  if (SYSTEM_EVENTS.has(request.eventType)) {
    throw errors.validation([
      {
        path: "eventType",
        message: "That event type is recorded by the system, not added by hand",
      },
    ]);
  }
  if (request.documentId !== null) {
    // Nothing links a document to an event yet, so a supplied id would dangle: reject it.
    throw errors.validation([
      { path: "documentId", message: "Documents cannot be attached to an event yet" },
    ]);
  }
}
