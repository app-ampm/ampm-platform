import { randomUUID } from "node:crypto";

import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { z } from "zod";

import { AppLogger } from "../../../common/logger.service.js";
import { requestContext, type RequestContext } from "../../../common/request-context.js";
import { PrismaService } from "../../../db/prisma.service.js";
import { ENV, type Env } from "../../../env.js";
import { JobQueue } from "../../../jobs/job-queue.js";
import { defineJob } from "../../../jobs/job.types.js";
import { AuditService } from "../../../policy/audit.service.js";
import type { Principal } from "../../../policy/principal.types.js";
import { ConfigService } from "../../admin/config/config.service.js";
import { PaymentAttemptsService } from "./payment-attempts.service.js";
import { assertSubscriptionMove } from "./subscription-moves.js";
import { SubscriptionsRepository } from "./subscriptions.repository.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const SYSTEM_PRINCIPAL: Principal = { type: "system", name: "subscription-unpaid" };

/** The sweep of purchases left unpaid (D-214): their `pending_payment` subscriptions are cancelled. */
export const subscriptionUnpaidJob = defineJob("crm.subscription.unpaid_sweep", z.object({}));

/**
 * Cancels, as the System (permission-matrix §7, D-214), a `pending_payment` subscription whose order
 * has waited longer than `subscription.policy.unpaidOrderDays` with no succeeded payment, so abandoned
 * purchases do not linger as if they were about to start. Hourly in the worker. Nobody is told: the
 * client never had the plan. It deletes nothing, and a re-run cancels nothing twice.
 */
@Injectable()
export class SubscriptionUnpaidService implements OnModuleInit {
  constructor(
    private readonly subscriptions: SubscriptionsRepository,
    private readonly attempts: PaymentAttemptsService,
    private readonly audit: AuditService,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly jobs: JobQueue,
    private readonly logger: AppLogger,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async onModuleInit(): Promise<void> {
    this.jobs.register(subscriptionUnpaidJob, async () => {
      await this.runSweep();
    });
    if (this.env.JOB_WORKER) {
      await this.jobs.scheduleRepeatable(subscriptionUnpaidJob, "30 * * * *", {});
    }
  }

  async runSweep(now: Date = new Date()): Promise<{ cancelled: number }> {
    const { unpaidOrderDays } = await this.config.get("subscription.policy");
    const cutoff = new Date(now.getTime() - unpaidOrderDays * DAY_MS);
    const reason = `No payment within ${unpaidOrderDays} days of the order`;
    return requestContext.run(this.systemContext(), async () => {
      let cancelled = 0;
      for (const ref of await this.subscriptions.findUnpaidBefore(cutoff)) {
        if (await this.cancelOne(ref.id, now, reason)) cancelled += 1;
      }
      if (cancelled > 0) this.logger.info("crm.subscription.unpaid_sweep", { cancelled });
      return { cancelled };
    });
  }

  /** One unpaid subscription, unless a capture has landed meanwhile; the webhook then activates it. */
  private async cancelOne(id: string, now: Date, reason: string): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      if (await this.subscriptions.hasSucceededPayment(id, tx)) return false;
      assertSubscriptionMove(requestContext.principal(), "pending_payment", "cancelled");
      const data = { cancelledAt: now, cancelReason: reason };
      const count = await this.subscriptions.transition(
        id,
        ["pending_payment"],
        "cancelled",
        tx,
        data,
      );
      if (count !== 1) return false;
      await this.attempts.closeOpen(id, tx);
      await this.audit.record(
        {
          action: "update",
          entityType: "subscription",
          entityId: id,
          before: { status: "pending_payment" },
          after: { status: "cancelled", reason },
        },
        tx,
      );
      return true;
    });
  }

  private systemContext(): RequestContext {
    return { requestId: randomUUID(), ip: null, principal: SYSTEM_PRINCIPAL, access: null };
  }
}
