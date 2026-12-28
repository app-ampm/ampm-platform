import { Injectable } from "@nestjs/common";
import {
  errors,
  type WeddingProjectCreateRequest,
  type WeddingProjectCreateResponse,
} from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import { storedDay } from "../../db/stored-times.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { SavedHotelLinks } from "../hotels/saved-hotel-links.service.js";
import {
  ClientRecords,
  linkedCounts,
  linkFaults,
  type LinkedRecords,
} from "./client-records.service.js";
import { clientsOf } from "./clients-of.js";
import { WeddingChecks } from "./wedding-checks.service.js";
import { nextWeddingCode } from "./wedding-code.js";
import { WeddingHotelsRepository } from "./wedding-hotels.repository.js";
import { WeddingNotices } from "./wedding-notices.js";
import { WeddingProjectsRepository } from "./wedding-projects.repository.js";
import { WeddingTeamRepository } from "./wedding-team.repository.js";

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
    private readonly catalogue: SavedHotelLinks,
    private readonly records: ClientRecords,
    private readonly audit: AuditService,
    private readonly notices: WeddingNotices,
  ) {}

  async create(
    principal: Principal,
    access: Access,
    request: WeddingProjectCreateRequest,
  ): Promise<WeddingProjectCreateResponse> {
    const actorId = staffId(principal);
    await this.checks.assert({ ...request, clientsOf: clientsOf(principal, access) });
    const created = await this.write(await this.withPlace(request), access, actorId);
    await this.notices.leadGiven(created.projectId, request.projectLeadUserId, actorId);
    return created;
  }

  /** A wedding given a hotel and no place is where that hotel is, as when the hotel is chosen later. */
  private async withPlace(
    request: WeddingProjectCreateRequest,
  ): Promise<WeddingProjectCreateRequest> {
    if (request.destinationId || !request.primaryHotelId) return request;
    const hotel = await this.catalogue.findHotel(request.primaryHotelId);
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
        linked: linkedCounts(linked),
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
    // The main agreement comes along whether or not it was ticked with the rest.
    const choice = link && {
      ...link,
      serviceAgreementIds: [
        ...link.serviceAgreementIds,
        ...(primaryServiceAgreementId ? [primaryServiceAgreementId] : []),
      ],
    };
    const linked = await this.records.take({ accountId, projectId, actorId }, choice, tx);
    const faults = linkFaults(link, linked, "link.");
    if (
      primaryServiceAgreementId &&
      !linked.serviceAgreementIds.includes(primaryServiceAgreementId)
    ) {
      const message = "Choose one of this client's agreements";
      faults.push({ path: "primaryServiceAgreementId", message });
    }
    if (faults.length > 0) throw errors.validation(faults);
    if (primaryServiceAgreementId) {
      await this.weddings.update(projectId, { primaryServiceAgreementId }, actorId, tx);
    }
    return linked;
  }
}
