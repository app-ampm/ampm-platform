import { Injectable } from "@nestjs/common";
import {
  errors,
  type LeadBulkAssignRequest,
  type LeadBulkAssignResponse,
  type LeadQuestionnaireTemplate,
  type LeadSourceList,
} from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import { AuditService } from "../../../policy/audit.service.js";
import { ConfigService } from "../../admin/config/config.service.js";
import { isTerminalLead, OWNED_STATUSES } from "./lead-status.js";
import { LeadsRepository } from "./leads.repository.js";

type Ownership = Awaited<ReturnType<LeadsRepository["findOwnership"]>>[number];

/**
 * The Sales workspace's board tools (TW-10/TW-11, D-234): the active lead sources the New lead form
 * and the filters offer, the questionnaire template, and bulk assign. Bulk assign holds the same rules
 * as assigning one lead, checked for every lead before any changes: all or nothing.
 */
@Injectable()
export class LeadWorkspaceService {
  constructor(
    private readonly leads: LeadsRepository,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly config: ConfigService,
  ) {}

  async sources(): Promise<LeadSourceList> {
    return { items: await this.leads.activeSources() };
  }

  questionnaire(): Promise<LeadQuestionnaireTemplate> {
    return this.config.get("crm.lead_questionnaire");
  }

  async bulkAssign(
    request: LeadBulkAssignRequest,
    actorId: string,
  ): Promise<LeadBulkAssignResponse> {
    const found = await this.leads.findOwnership(request.leadIds);
    if (found.length !== request.leadIds.length) throw errors.notFound("No such lead");
    assertAssignable(found, request.ownerUserId);
    if (request.ownerUserId !== null && !(await this.leads.isActiveStaff(request.ownerUserId))) {
      throw errors.validation([
        { path: "ownerUserId", message: "The owner must be an active staff member" },
      ]);
    }
    const assigned = await this.prisma.$transaction(async (tx) => {
      const count = await this.leads.assignMany(request.leadIds, request.ownerUserId, actorId, tx);
      for (const lead of found) {
        await this.audit.record(
          {
            action: "update",
            entityType: "lead",
            entityId: lead.id,
            before: { ownerUserId: lead.ownerUserId },
            after: { ownerUserId: request.ownerUserId, bulk: true },
            maskImages: false,
          },
          tx,
        );
      }
      return count;
    });
    return { assigned };
  }
}

/** Refuses the batch, naming the first lead that cannot take the change (as a single assign would). */
function assertAssignable(found: readonly Ownership[], ownerUserId: string | null): void {
  const terminal = found.find((lead) => isTerminalLead(lead.status));
  if (terminal) {
    throw errors.conflict(`${terminal.name} is ${terminal.status}, so its owner cannot change`);
  }
  if (ownerUserId !== null) return;
  const owned = found.find((lead) => OWNED_STATUSES.includes(lead.status));
  if (owned) {
    throw errors.validation([
      {
        path: "ownerUserId",
        message: `${owned.name} is past new and must keep an owner`,
      },
    ]);
  }
}
