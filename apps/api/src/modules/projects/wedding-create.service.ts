import { Injectable } from "@nestjs/common";
import {
  errors,
  type ErrorDetail,
  type WeddingProjectCreateRequest,
  type WeddingProjectCreateResponse,
} from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { EnquiryLinks } from "../consultancy/enquiry-links.service.js";
import { AgreementLinks } from "../crm/service-agreements/agreement-links.service.js";
import { SavedHotelLinks } from "../hotels/saved-hotel-links.service.js";
import { WeddingChecks } from "./wedding-checks.service.js";
import { nextWeddingCode } from "./wedding-code.js";
import { WeddingHotelsRepository } from "./wedding-hotels.repository.js";
import { WeddingNotices } from "./wedding-notices.js";
import { WeddingProjectsRepository } from "./wedding-projects.repository.js";
import { storedDay } from "./wedding-projects.view.js";
import { WeddingTeamRepository } from "./wedding-team.repository.js";

/** The ids of the account's records a new wedding took with it, by kind. */
interface LinkedRecords {
  readonly savedHotelIds: string[];
  readonly enquiryIds: string[];
  readonly serviceAgreementIds: string[];
  readonly bookingMilestones: number;
}

/** The fault of a ticked record the wedding could not take, or null when it took every one. */
function untaken(
  path: string,
  asked: readonly string[] | undefined,
  taken: readonly string[],
): ErrorDetail | null {
  if ((asked ?? []).every((id) => taken.includes(id))) return null;
  return { path, message: "One of these is on another wedding or is no longer there. Look again." };
}

/**
 * Creates a wedding (TW-31, AC-06.1) in one transaction: its code, its record in `setup`, its main hotel
 * when one is chosen, its lead on the team, and the client's saved hotels, enquiries (with their booking steps) and agreements linked to it.
 * If any part fails, no wedding is made and nothing is linked. Its lead is told once it exists.
 */
@Injectable()
export class WeddingCreate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly checks: WeddingChecks,
    private readonly weddings: WeddingProjectsRepository,
    private readonly hotels: WeddingHotelsRepository,
    private readonly team: WeddingTeamRepository,
    private readonly savedHotels: SavedHotelLinks,
    private readonly enquiries: EnquiryLinks,
    private readonly agreements: AgreementLinks,
    private readonly audit: AuditService,
    private readonly notices: WeddingNotices,
  ) {}

  async create(
    principal: Principal,
    access: Access,
    request: WeddingProjectCreateRequest,
  ): Promise<WeddingProjectCreateResponse> {
    await this.checks.assert(request);
    const actorId = staffId(principal);
    const created = await this.write(await this.withPlace(request), access, actorId);
    await this.notices.leadGiven(created.projectId, request.projectLeadUserId, actorId);
    return created;
  }

  /** A wedding given a hotel and no place is where that hotel is, as when the hotel is chosen later. */
  private async withPlace(
    request: WeddingProjectCreateRequest,
  ): Promise<WeddingProjectCreateRequest> {
    if (request.destinationId || !request.primaryHotelId) return request;
    const hotel = await this.savedHotels.findHotel(request.primaryHotelId);
    return { ...request, destinationId: hotel?.destinationId ?? null };
  }

  private write(
    request: WeddingProjectCreateRequest,
    access: Access,
    actorId: string,
  ): Promise<WeddingProjectCreateResponse> {
    return this.prisma.$transaction(async (tx) => {
      const { id: projectId, code } = await this.insert(request, actorId, tx);
      // One who reaches only their own weddings joins the one they made, or it would be out of their reach.
      if (access.scope !== "all") {
        await this.team.join({ projectId, userId: actorId, projectRole: "staff", actorId }, tx);
      }
      await this.team.handOver({ projectId, leadUserId: request.projectLeadUserId, actorId }, tx);
      const linked = await this.takeRecords(projectId, request, actorId, tx);
      await this.audit.record(
        {
          action: "create",
          entityType: "wedding_project",
          entityId: projectId,
          projectId,
          after: { code, ...request, link: undefined, linked },
        },
        tx,
      );
      return {
        projectId,
        code,
        linked: {
          savedHotels: linked.savedHotelIds.length,
          enquiries: linked.enquiryIds.length,
          serviceAgreements: linked.serviceAgreementIds.length,
          bookingMilestones: linked.bookingMilestones,
        },
      };
    });
  }

  /**
   * The record itself, with its main hotel on its list of hotels (D-311). Its main agreement is set once
   * the agreement is known to be the client's.
   */
  private async insert(
    request: WeddingProjectCreateRequest,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<{ id: string; code: string }> {
    const createdAt = new Date();
    const code = await nextWeddingCode(tx, createdAt);
    const {
      link: _link,
      primaryServiceAgreementId: _agreement,
      dateFrom,
      dateTo,
      ...rest
    } = request;
    const row = await this.weddings.create(
      {
        ...rest,
        code,
        dateFrom: storedDay(dateFrom),
        dateTo: storedDay(dateTo),
        createdAt,
        createdBy: actorId,
      },
      tx,
    );
    const { primaryHotelId: hotelId } = request;
    if (hotelId) {
      const main = { hotelId, hotelRole: "primary", notes: null } as const;
      await this.hotels.put({ projectId: row.id, ...main, actorId }, tx);
    }
    return { id: row.id, code };
  }

  /** Links the client's records: every one on no wedding yet, or only those ticked. */
  private async takeRecords(
    projectId: string,
    { accountId, link, primaryServiceAgreementId }: WeddingProjectCreateRequest,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<LinkedRecords> {
    const to = { accountId, projectId, actorId };
    // The main agreement comes along whether or not it was ticked with the rest.
    const agreementIds = link && [
      ...link.serviceAgreementIds,
      ...(primaryServiceAgreementId ? [primaryServiceAgreementId] : []),
    ];
    const savedHotelIds = await this.savedHotels.link({ ...to, ids: link?.savedHotelIds }, tx);
    const { enquiryIds, bookingMilestones } = await this.enquiries.link(
      { ...to, ids: link?.enquiryIds },
      tx,
    );
    const serviceAgreementIds = await this.agreements.link({ ...to, ids: agreementIds }, tx);
    const faults = [
      untaken("link.savedHotelIds", link?.savedHotelIds, savedHotelIds),
      untaken("link.enquiryIds", link?.enquiryIds, enquiryIds),
      untaken("link.serviceAgreementIds", link?.serviceAgreementIds, serviceAgreementIds),
      primaryServiceAgreementId && !serviceAgreementIds.includes(primaryServiceAgreementId)
        ? { path: "primaryServiceAgreementId", message: "Choose one of this client's agreements" }
        : null,
    ].filter((fault) => fault !== null);
    if (faults.length > 0) throw errors.validation(faults);
    if (primaryServiceAgreementId) {
      await this.weddings.update(projectId, { primaryServiceAgreementId }, actorId, tx);
    }
    return { savedHotelIds, enquiryIds, serviceAgreementIds, bookingMilestones };
  }
}
