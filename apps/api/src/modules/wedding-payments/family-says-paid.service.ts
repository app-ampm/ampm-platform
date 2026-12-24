import { Injectable } from "@nestjs/common";
import { errors, type FamilyMilestonePage } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { FamilyPaymentsService } from "./family-payments.service.js";
import { MilestonesRepository } from "./milestones.repository.js";
import { PaymentNotices } from "./payment-notices.js";
import { PaymentWrites } from "./payment-writes.service.js";

/**
 * A family says it has made a bank transfer (CP-25, D-326). It tells Finance where to look and stops the reminders;
 * it is no payment, and moves no status and no sum: Finance writes the money down once the bank shows it.
 */
@Injectable()
export class FamilySaysPaid {
  constructor(
    private readonly prisma: PrismaService,
    private readonly payments: FamilyPaymentsService,
    private readonly records: WeddingRecords,
    private readonly milestones: MilestonesRepository,
    private readonly writes: PaymentWrites,
    private readonly notices: PaymentNotices,
  ) {}

  /** Said again, by the same person or another, it stays as it was first said, and nobody is told twice. */
  async say(
    principal: Principal,
    milestoneId: string,
    now: Date = new Date(),
  ): Promise<FamilyMilestonePage> {
    if (principal.type !== "client") throw errors.notFound();
    const { userId } = principal;
    const { wedding } = await this.payments.one(principal, milestoneId);
    const isNews = await this.prisma.$transaction(async (tx) => {
      await this.records.lock(wedding.id, tx);
      const milestone = await this.milestones.find(wedding.id, milestoneId, tx);
      if (!milestone) throw errors.notFound();
      if (milestone.status !== "invoiced") {
        throw errors.conflict("Nothing is owed on this now");
      }
      if (milestone.saidPaidAt !== null) return false;
      const said = { saidPaidAt: now, saidPaidBy: userId };
      await this.milestones.update(milestoneId, said, userId, tx);
      await this.writes.record({ wedding, tx }, "payment_milestone", {
        action: "update",
        entityId: milestoneId,
        before: { saidPaidAt: null },
        after: { saidPaidAt: now },
      });
      return true;
    });
    if (isNews) await this.notices.saidPaid(wedding.id);
    return this.payments.one(principal, milestoneId);
  }
}
