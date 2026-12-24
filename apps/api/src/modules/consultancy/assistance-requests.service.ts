import { randomUUID } from "node:crypto";

import { Injectable } from "@nestjs/common";
import {
  errors,
  serviceKey,
  type AssistanceRequest,
  type AssistanceRequestItem,
  type AssistanceRequestResponse,
  type AssistanceServiceList,
  type AssistanceServiceView,
  type ServiceKey,
} from "@ampm/core";
import { holdsKey } from "@ampm/policy";

import { AppLogger } from "../../common/logger.service.js";
import { EventBus } from "../../jobs/event-bus.js";
import { entitlementGate } from "../../policy/entitlement-gate.js";
import { type Principal, toPolicyPrincipal } from "../../policy/principal.types.js";
import { ConfigService } from "../admin/config/config.service.js";
import { hotelAssistanceDemoRequested } from "../crm/leads/hotel-assistance.events.js";
import { ServiceTypesService } from "../crm/service-agreements/service-types.service.js";
import { HotelsService } from "../hotels/hotels.service.js";
import { demoRequestNote } from "./demo-request-note.js";
import { assertStayAhead } from "./day-checks.js";
import { EnquiryCreator } from "./enquiry-creator.js";
import { EnquiryWedding } from "./enquiry-wedding.service.js";
import { EnquiryDraftsRepository } from "./enquiry-drafts.repository.js";
import { EnquiryInsightsRepository } from "./enquiry-insights.repository.js";
import { EnquiriesRepository } from "./enquiries.repository.js";
import { toEnquiryClientView } from "./enquiries.view.js";

/** Who on the team reads what a client asked for, and so the names of the services in it. */
const ENQUIRIES_READ = "consultancy.enquiries.read";

/**
 * The full CP-07 request (W5 slice 5c, D-227): the hotel-assistance services on offer, each said to be
 * included or chargeable (U-3; the chargeable set is configuration, never a fee); one request for one or
 * more hotels, each its own enquiry, sent or kept a draft; and a draft discarded. Gated like the single
 * request: `hotel_assistance` (to write, for the writes), else absence. A demo prospect goes to Sales (P-7).
 */
@Injectable()
export class AssistanceRequestsService {
  constructor(
    private readonly enquiries: EnquiriesRepository,
    private readonly drafts: EnquiryDraftsRepository,
    private readonly creator: EnquiryCreator,
    private readonly wedding: EnquiryWedding,
    private readonly hotels: HotelsService,
    private readonly serviceTypes: ServiceTypesService,
    private readonly config: ConfigService,
    private readonly bus: EventBus,
    private readonly insights: EnquiryInsightsRepository,
    private readonly logger: AppLogger,
  ) {}

  /** The services and their names: for a client who may ask, and for staff who read what was asked. */
  async services(principal: Principal): Promise<AssistanceServiceList> {
    if (principal.type !== "staff") entitlementGate(principal, "hotel_assistance", false);
    else if (!holdsKey(toPolicyPrincipal(principal), ENQUIRIES_READ)) throw errors.notFound();
    return { items: await this.catalogue() };
  }

  async request(principal: Principal, body: AssistanceRequest): Promise<AssistanceRequestResponse> {
    const { ent, userId } = entitlementGate(principal, "hotel_assistance", true);
    assertStayAhead(body.details.dateFrom, "details.dateFrom");
    const accountId = await this.accountIdOrThrow(userId);
    await this.requireOffered(body.services);
    if (principal.type === "demo") return this.routeToSales(accountId, userId, body);
    // Every hotel in reach before any is written, so one out of reach leaves the others unsent too.
    const reach = { hotelReach: ent.hotelReach, userId };
    for (const hotelId of body.hotelIds) {
      await this.hotels.requireHotelInReach(reach, hotelId);
    }
    // A draft is for no wedding yet: it joins theirs as it is sent.
    const projectId = body.asDraft ? null : await this.wedding.forClient(accountId);
    const items: AssistanceRequestItem[] = [];
    for (const hotelId of body.hotelIds) {
      const { row, existing } = await this.creator.submit({
        accountId,
        projectId,
        requesterId: userId,
        actorId: userId,
        request: { ...body.details, hotelId },
        summary: null,
        services: body.services,
        asDraft: body.asDraft,
      });
      const extras = await this.insights.clientExtrasOf(row);
      items.push({ enquiry: toEnquiryClientView(row, extras), existing });
    }
    return { kind: "enquiries", items };
  }

  /** The client's own draft, discarded; a sent enquiry is withdrawn instead (409), another's is a 404. */
  async discardDraft(principal: Principal, id: string): Promise<void> {
    const { userId } = entitlementGate(principal, "hotel_assistance", true);
    const accountId = await this.accountIdOrThrow(userId);
    if ((await this.drafts.discard(id, accountId, userId)) > 0) return;
    if (!(await this.enquiries.findByIdForAccount(id, accountId))) throw errors.notFound();
    throw errors.conflict("Only a draft can be discarded; withdraw a sent enquiry instead");
  }

  /** The active hotel-assistance services, by name, each with whether the plan includes it. */
  private async catalogue(): Promise<AssistanceServiceView[]> {
    const [types, policy] = await Promise.all([
      this.serviceTypes.listActive(),
      this.config.get("consultancy.chargeable_services"),
    ]);
    return types.items.flatMap((type) => {
      const key = serviceKey.safeParse(type.serviceKey);
      if (type.category !== "hotel_assistance" || !key.success) return [];
      const chargeable = policy.chargeableServiceKeys.includes(key.data);
      return [{ key: key.data, name: type.name, chargeable }];
    });
  }

  private async requireOffered(keys: readonly ServiceKey[]): Promise<void> {
    const offered = new Set((await this.catalogue()).map((service) => service.key));
    if (keys.every((key) => offered.has(key))) return;
    throw errors.validation([{ path: "services", message: "Choose services AMPM offers" }]);
  }

  /**
   * A demo prospect's request is a Sales lead activity, never an enquiry (P-7): one event for the first
   * hotel, its note saying every hotel and all that was asked for. Best-effort, as the single request is.
   */
  private async routeToSales(
    accountId: string,
    demoUserId: string,
    body: AssistanceRequest,
  ): Promise<AssistanceRequestResponse> {
    const [hotelId] = body.hotelIds;
    if (hotelId) {
      const asked = (await this.catalogue()).filter((service) =>
        body.services.includes(service.key),
      );
      const requestNote = demoRequestNote({
        hotels: await this.insights.hotelNamesInOrder(body.hotelIds),
        services: asked.map((service) => service.name),
        details: body.details,
      });
      const requestId = randomUUID();
      await this.bus
        .emit(hotelAssistanceDemoRequested, {
          requestId,
          accountId,
          hotelId,
          demoUserId,
          requestNote,
        })
        .catch(() => this.logger.warn("consultancy.demo_request_failed", { accountId }));
    }
    return { kind: "routed_to_sales" };
  }

  private async accountIdOrThrow(userId: string): Promise<string> {
    const accountId = await this.enquiries.accountIdForUser(userId);
    if (!accountId) throw errors.notFound();
    return accountId;
  }
}
