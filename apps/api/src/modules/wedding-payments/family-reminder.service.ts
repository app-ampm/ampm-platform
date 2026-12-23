import { Injectable } from "@nestjs/common";
import { errors, indiaDate, type WeddingPayments } from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { MilestoneStanding } from "./milestone-standing.service.js";
import { MilestonesRepository, NOT_SAID_PAID } from "./milestones.repository.js";
import type { MilestoneAt } from "./milestones.service.js";
import { PaymentNotices } from "./payment-notices.js";
import { PaymentReads } from "./payment-reads.service.js";
import { PaymentWrites } from "./payment-writes.service.js";
import { lastTold } from "./reminder-days.js";

/**
 * Finance reminds a family of an invoice by hand (TW-82, D-325): once a day at most, whatever told them last. It
 * also answers a family that said it has paid: AMPM looked, and did not find it (D-326).
 */
@Injectable()
export class FamilyReminder {
  constructor(
    private readonly writes: PaymentWrites,
    private readonly reads: PaymentReads,
    private readonly standing: MilestoneStanding,
    private readonly milestones: MilestonesRepository,
    private readonly records: WeddingRecords,
    private readonly notices: PaymentNotices,
  ) {}

  async remind(
    principal: Principal,
    access: Access,
    { projectId, milestoneId }: MilestoneAt,
    now: Date = new Date(),
  ): Promise<WeddingPayments> {
    const { view, isLate } = await this.writes.on(principal, access, projectId, async (held) => {
      const { milestone, invoice } = await this.standing.now(held, milestoneId);
      const { dueDate, remindedAt, saidPaidAt, status } = milestone;
      if (status !== "invoiced" || dueDate === null || !invoice) {
        throw errors.conflict("Nothing is owed on an invoice for this milestone");
      }
      if ((await this.records.familyOf(projectId)).length === 0) {
        throw errors.conflict("Nobody in the family signs in yet, so nobody would hear it");
      }
      const told = lastTold({ dueDate, remindedAt, sentAt: invoice.sentAt });
      if (told !== null && told >= indiaDate(now)) {
        throw errors.conflict("The family heard from AMPM about this today");
      }
      const change = {
        before: { remindedAt, saidPaidAt },
        after: { remindedAt: now, saidPaidAt: null },
      };
      const patch = { remindedAt: now, ...NOT_SAID_PAID };
      await this.milestones.update(milestoneId, patch, staffId(principal), held.tx);
      const event = { action: "update", entityId: milestoneId, ...change } as const;
      await this.writes.record(held, "payment_milestone", event);
      return { view: await this.reads.after(held), isLate: dueDate < indiaDate(now) };
    });
    const key = isLate ? "payment.late" : "payment.due_soon";
    await this.notices.reminded(projectId, milestoneId, key);
    return view;
  }
}
