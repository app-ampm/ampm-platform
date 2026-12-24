import { randomUUID } from "node:crypto";

import { Injectable } from "@nestjs/common";
import {
  errors,
  isHotelEnquiryWithdrawable,
  type EntitlementModule,
  type HotelAssistanceRequestResponse,
  type HotelEnquiryClientDetailView,
  type HotelEnquiryClientPage,
  type HotelEnquiryClientUpdateRequest,
  type HotelEnquiryClientView,
  type HotelEnquiryCreateRequest,
  type HotelEnquiryListQuery,
} from "@ampm/core";
import type { Entitlements } from "@ampm/policy";

import { AppLogger } from "../../common/logger.service.js";
import { PrismaService } from "../../db/prisma.service.js";
import { EventBus } from "../../jobs/event-bus.js";
import { ClientWeddingGate } from "../../policy/client-wedding-gate.js";
import { entitlementGate } from "../../policy/entitlement-gate.js";
import type { Principal } from "../../policy/principal.types.js";
import { hotelAssistanceDemoRequested } from "../crm/leads/hotel-assistance.events.js";
import { HotelsService } from "../hotels/hotels.service.js";
import { demoRequestNote } from "./demo-request-note.js";
import { assertStayAhead } from "./day-checks.js";
import { EnquiryCreator } from "./enquiry-creator.js";
import { EnquiryWedding } from "./enquiry-wedding.service.js";
import { EnquiryEventsRepository } from "./enquiry-events.repository.js";
import { EnquiryInsightsRepository, NO_CLIENT_EXTRAS } from "./enquiry-insights.repository.js";
import { EnquiryNotices } from "./enquiry-notices.js";
import { EnquiryWithdrawal } from "./enquiry-withdrawal.js";
import { EnquiriesRepository, type EnquiryRow } from "./enquiries.repository.js";
import { toEnquiryClientDetailView, toEnquiryClientView } from "./enquiries.view.js";
import { isTerminalEnquiry } from "./enquiry-status.js";

/**
 * The CP-07 "request hotel assistance" boundary Module C stopped at, plus the client's view of their own
 * enquiries (CP-08). Gated on the `hotel_assistance` entitlement reach (an active subscription, an active
 * agreement or an active project opens it); staff/system and a trial/no-subscription client are absence
 * (404). A DEMO prospect is routed to Sales — a `demo` lead activity on the originating lead, never an
 * enquiry (P-7, AC-03.4) — through a domain event CRM handles. The client only ever sees CLIENT fields.
 * An enquiry that belongs to a wedding on hold is read, not changed (ClientWeddingGate, D-307).
 */
@Injectable()
export class EnquiriesClientService {
  constructor(
    private readonly enquiries: EnquiriesRepository,
    private readonly events: EnquiryEventsRepository,
    private readonly hotels: HotelsService,
    private readonly bus: EventBus,
    private readonly prisma: PrismaService,
    private readonly logger: AppLogger,
    private readonly notices: EnquiryNotices,
    private readonly creator: EnquiryCreator,
    private readonly wedding: EnquiryWedding,
    private readonly withdrawal: EnquiryWithdrawal,
    private readonly insights: EnquiryInsightsRepository,
    private readonly weddingGate: ClientWeddingGate,
  ) {}

  async requestAssistance(
    principal: Principal,
    request: HotelEnquiryCreateRequest,
  ): Promise<HotelAssistanceRequestResponse> {
    const { ent, userId } = this.gate(principal, "hotel_assistance", true);
    assertStayAhead(request.dateFrom, "dateFrom");
    const accountId = await this.accountIdOrThrow(userId);
    if (principal.type === "demo") {
      // Best-effort after the account is resolved: CRM logs the activity + notifies synchronously, but a
      // handler failure must not fail the prospect's request (the lead-enquiry notify pattern).
      await this.bus
        .emit(hotelAssistanceDemoRequested, {
          requestId: randomUUID(),
          accountId,
          hotelId: request.hotelId,
          demoUserId: userId,
          requestNote: demoRequestNote({
            hotels: await this.insights.hotelNamesInOrder([request.hotelId]),
            services: [],
            details: request,
          }),
        })
        .catch(() => this.logger.warn("consultancy.demo_request_failed", { accountId }));
      return { kind: "routed_to_sales" };
    }
    // A client may only enquire about a hotel they can actually reach (Module D → C via the C service).
    const reach = { hotelReach: ent.hotelReach, userId };
    await this.hotels.requireHotelInReach(reach, request.hotelId);
    // One open enquiry per account and hotel (AC-26): an open one comes back rather than a second.
    const { row } = await this.creator.submit({
      accountId,
      projectId: await this.wedding.forClient(accountId),
      requesterId: userId,
      actorId: userId,
      request,
      summary: null,
    });
    return { kind: "enquiry", enquiry: await this.view(row) };
  }

  async listOwn(
    principal: Principal,
    query: HotelEnquiryListQuery,
  ): Promise<HotelEnquiryClientPage> {
    const { userId } = this.gate(principal, "hotel_assistance", false);
    const accountId = await this.accountIdOrThrow(userId);
    const { rows, nextCursor } = await this.enquiries.listForAccount(accountId, query);
    const extras = await this.insights.clientExtrasFor(rows);
    return {
      items: rows.map((row) => toEnquiryClientView(row, extras.get(row.id) ?? NO_CLIENT_EXTRAS)),
      nextCursor,
    };
  }

  async getOwn(principal: Principal, id: string): Promise<HotelEnquiryClientDetailView> {
    const { userId } = this.gate(principal, "hotel_assistance", false);
    const accountId = await this.accountIdOrThrow(userId);
    const row = await this.requireOwn(id, accountId);
    const events = await this.events.listByEnquiry(row.id);
    return toEnquiryClientDetailView(row, await this.insights.clientExtrasOf(row), events);
  }

  async updateOwnNote(
    principal: Principal,
    id: string,
    request: HotelEnquiryClientUpdateRequest,
  ): Promise<HotelEnquiryClientView> {
    const { userId } = this.gate(principal, "hotel_assistance", false);
    const accountId = await this.accountIdOrThrow(userId);
    const row = await this.requireOwn(id, accountId);
    await this.weddingGate.assertWritable(principal, "hotel_assistance", row.projectId);
    if (isTerminalEnquiry(row.status)) throw errors.conflict("A closed enquiry is read-only");
    await this.enquiries.updateNotesClient(id, request.notesClient, userId);
    return this.view(await this.requireOwn(id, accountId));
  }

  /**
   * Withdraw the client's own enquiry (CP-09): close it with outcome `withdrawn` while it is still in the
   * active pipeline, under §7 and audited (EnquiryWithdrawal, D-229). A confirmed or already-closed enquiry is not withdrawable (409) — the client app
   * hides the action there, and this is the server's backstop. Closing frees the account to enquire about
   * the hotel again (findOpenForAccountHotel excludes closed).
   */
  async withdrawOwn(principal: Principal, id: string): Promise<HotelEnquiryClientView> {
    const { userId } = this.gate(principal, "hotel_assistance", false);
    const accountId = await this.accountIdOrThrow(userId);
    const current = await this.requireOwn(id, accountId);
    await this.weddingGate.assertWritable(principal, "hotel_assistance", current.projectId);
    if (isTerminalEnquiry(current.status)) throw errors.conflict("This enquiry is already closed");
    if (!isHotelEnquiryWithdrawable(current.status)) {
      throw errors.conflict("This enquiry can no longer be withdrawn");
    }
    await this.withdrawal.withdraw(principal, current);
    return this.view(await this.requireOwn(id, accountId));
  }

  private async view(row: EnquiryRow): Promise<HotelEnquiryClientView> {
    return toEnquiryClientView(row, await this.insights.clientExtrasOf(row));
  }

  private async requireOwn(id: string, accountId: string): Promise<EnquiryRow> {
    const row = await this.enquiries.findByIdForAccount(id, accountId);
    if (!row) throw errors.notFound();
    return row;
  }

  /** The shared client-entitlement gate (code.md reuse-first): anyone but a client/demo, a missing
   *  module, or — for a write — a read-only `hotel_assistance`, is absence (404). */
  private gate(
    principal: Principal,
    module: EntitlementModule,
    needWrite: boolean,
  ): { ent: Entitlements; userId: string } {
    return entitlementGate(principal, module, needWrite);
  }

  private async accountIdOrThrow(userId: string): Promise<string> {
    const accountId = await this.enquiries.accountIdForUser(userId);
    if (!accountId) throw errors.notFound();
    return accountId;
  }
}
