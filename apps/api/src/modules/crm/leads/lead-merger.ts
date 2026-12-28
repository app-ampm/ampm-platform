import { Injectable } from "@nestjs/common";

import type { Prisma } from "../../../generated/prisma/client.js";
import { AuditService } from "../../../policy/audit.service.js";
import { LeadActivitiesRepository } from "./lead-activities.repository.js";
import type { LeadRow } from "./lead-row.js";
import { LeadsRepository } from "./leads.repository.js";

/**
 * Makes one lead of two, in the caller's transaction: what was done and planned on the duplicate moves to the survivor, so
 * that no call planned on it is forgotten, and the duplicate closes as `merged`, audited. Whether they are the same person
 * is the caller's to know: Sales says so (AC-01.6), or a code that came back right does (D-442).
 *
 * @example
 * await this.merger.merge(duplicate, survivor.id, actorId, tx);
 */
@Injectable()
export class LeadMerger {
  constructor(
    private readonly leads: LeadsRepository,
    private readonly activities: LeadActivitiesRepository,
    private readonly audit: AuditService,
  ) {}

  async merge(
    duplicate: Pick<LeadRow, "id" | "status">,
    survivorId: string,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await this.activities.reassignLead(duplicate.id, survivorId, actorId, tx);
    await this.leads.closeAsDuplicate(duplicate.id, survivorId, actorId, tx);
    await this.audit.record(
      {
        action: "update",
        entityType: "lead",
        entityId: duplicate.id,
        before: { status: duplicate.status },
        after: { status: "closed", closedReason: "merged", mergedInto: survivorId },
        maskImages: false,
      },
      tx,
    );
  }
}
