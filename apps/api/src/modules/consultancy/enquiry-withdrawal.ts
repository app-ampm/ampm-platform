import { Injectable } from "@nestjs/common";
import { errors, hotelEnquiryWithdrawableStatuses } from "@ampm/core";
import { canTransition } from "@ampm/policy";

import { PrismaService } from "../../db/prisma.service.js";
import { AuditService } from "../../policy/audit.service.js";
import { toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { EnquiryEventsRepository } from "./enquiry-events.repository.js";
import { EnquiriesRepository, type EnquiryRow } from "./enquiries.repository.js";
import { ProposalApprovals } from "./proposal-approvals.service.js";

/**
 * A client withdraws their own enquiry (CP-09) under §7 (W5 slice 5e, D-229): "any → closed" lets the
 * account's client close it with the outcome withdrawn while it is active, which the caller has checked.
 * In one transaction: the status write, guarded to the withdrawable statuses (a race with a staff move or
 * a second withdraw moves 0 rows and is a 409, never a clobber or a doubled event), the client-visible
 * `status_change` event and the audit row, before and after, as every §7 move has (§9), and the end of
 * whatever a wedding's family was asked about it (D-317).
 */
@Injectable()
export class EnquiryWithdrawal {
  constructor(
    private readonly enquiries: EnquiriesRepository,
    private readonly events: EnquiryEventsRepository,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly approvals: ProposalApprovals,
  ) {}

  async withdraw(principal: Principal, current: EnquiryRow): Promise<void> {
    if (principal.type === "system") throw errors.notFound();
    // The account was looked up from the signed-in client, never taken from the request.
    const policy = { ...toPolicyPrincipal(principal), accountIds: [current.accountId] };
    const allowed = canTransition(policy, "hotel_enquiry", current.status, "closed", {
      accountId: current.accountId,
    });
    if (!allowed) throw errors.notFound();
    await this.persist(current, principal.userId);
  }

  private async persist(current: EnquiryRow, userId: string): Promise<void> {
    const closed = { status: "closed" as const, outcome: "withdrawn" as const };
    await this.prisma.$transaction(async (tx) => {
      const patch = { ...closed, closedAt: new Date() };
      const moved = await this.enquiries.updateStatusFrom(
        current.id,
        hotelEnquiryWithdrawableStatuses,
        patch,
        userId,
        tx,
      );
      if (moved === 0) throw errors.conflict("This enquiry can no longer be withdrawn");
      await this.approvals.enquiryClosed(current.id, userId, tx);
      const event = { enquiryId: current.id, eventType: "status_change" as const };
      await this.events.create(
        {
          ...event,
          occurredAt: new Date(),
          userId,
          summary: null,
          internalOnly: false,
          documentId: null,
        },
        userId,
        tx,
      );
      await this.audit.record(
        {
          action: "update",
          entityType: "hotel_enquiry",
          entityId: current.id,
          before: { status: current.status, outcome: current.outcome },
          after: closed,
          maskImages: false,
        },
        tx,
      );
    });
  }
}
