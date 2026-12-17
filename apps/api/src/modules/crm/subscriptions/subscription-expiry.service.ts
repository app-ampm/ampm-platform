import { randomUUID } from "node:crypto";

import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { z } from "zod";

import { AppLogger } from "../../../common/logger.service.js";
import { requestContext, type RequestContext } from "../../../common/request-context.js";
import { PrismaService } from "../../../db/prisma.service.js";
import { ENV, type Env } from "../../../env.js";
import type { Prisma, SubscriptionStatus } from "../../../generated/prisma/client.js";
import { JobQueue } from "../../../jobs/job-queue.js";
import { defineJob } from "../../../jobs/job.types.js";
import { AuditService } from "../../../policy/audit.service.js";
import type { Principal } from "../../../policy/principal.types.js";
import { ConfigService } from "../../admin/config/config.service.js";
import { assertSubscriptionMove } from "./subscription-moves.js";
import { SubscriptionNotices } from "./subscription-notices.js";
import { SubscriptionTermsRepository } from "./subscription-terms.repository.js";
import { SubscriptionsRepository, type SubscriptionRef } from "./subscriptions.repository.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const SYSTEM_PRINCIPAL: Principal = { type: "system", name: "subscription-expiry" };

/** The subscription expiry sweep (§8, AC-02.7): active → expiring at the notice window, → expired at term end. */
export const subscriptionExpiryJob = defineJob("crm.subscription.expiry_sweep", z.object({}));

/**
 * Moves subscriptions through their term's end. Scheduled hourly in the worker (inline/on-demand in
 * dev and tests). It changes status only — it deletes nothing (AC-02.7) — and "removes the subscription
 * modules" happens for free: entitlements are computed from the status, so an `expired` subscription
 * resolves to the lapsed source on the next request once its account's cache is invalidated.
 */
@Injectable()
export class SubscriptionExpiryService implements OnModuleInit {
  constructor(
    private readonly subscriptions: SubscriptionsRepository,
    private readonly terms: SubscriptionTermsRepository,
    private readonly audit: AuditService,
    private readonly notices: SubscriptionNotices,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly jobs: JobQueue,
    private readonly logger: AppLogger,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async onModuleInit(): Promise<void> {
    this.jobs.register(subscriptionExpiryJob, async () => {
      await this.runSweep();
    });
    if (this.env.JOB_WORKER) {
      await this.jobs.scheduleRepeatable(subscriptionExpiryJob, "0 * * * *", {});
    }
  }

  async runSweep(now: Date = new Date()): Promise<{ expiring: number; expired: number }> {
    const { expiryNoticeDays } = await this.config.get("subscription.policy");
    const noticeBefore = new Date(now.getTime() + expiryNoticeDays * DAY_MS);
    return requestContext.run(this.systemContext(), async () => {
      const expired = await this.markExpired(now);
      const expiring = await this.markExpiring(now, noticeBefore);
      if (expired + expiring > 0) {
        this.logger.info("crm.subscription.expiry_sweep", { expiring, expired });
      }
      return { expiring, expired };
    });
  }

  /**
   * Past the term end: expired, which removes the subscription's entitlements. §7 has no
   * active → expired move, so a subscription the notice window missed reaches expiring first.
   */
  private async markExpired(now: Date): Promise<number> {
    const due = await this.subscriptions.findDueForExpiry(now);
    for (const ref of due) {
      await this.prisma.$transaction(async (tx) => {
        await this.move(ref.id, "active", "expiring", tx);
        await this.move(ref.id, "expiring", "expired", tx);
      });
      await this.tell(ref, now, "subscription.expired", { invalidate: true });
    }
    return due.length;
  }

  /** Inside the notice window: active → expiring; access is retained, so only notify (no cache bust). */
  private async markExpiring(now: Date, noticeBefore: Date): Promise<number> {
    const due = await this.subscriptions.findDueForExpiringNotice(now, noticeBefore);
    for (const ref of due) {
      await this.prisma.$transaction((tx) => this.move(ref.id, "active", "expiring", tx));
      await this.tell(ref, now, "subscription.expiring", { invalidate: false });
    }
    return due.length;
  }

  /**
   * The notice of an ending term, unless the client has already renewed (D-217): a paid term that
   * outlasts this one means nothing ends for them, so only the entitlement cache is refreshed.
   */
  private async tell(
    ref: SubscriptionRef,
    now: Date,
    key: string,
    options: { invalidate: boolean },
  ): Promise<void> {
    if (await this.terms.hasLaterTerm(ref.accountId, ref.id, now)) {
      if (options.invalidate) await this.notices.refresh(ref.accountId);
      return;
    }
    await this.notices.afterChange(ref.accountId, key, options);
  }

  /**
   * One §7 move as the System (D-202): checked against the matrix, then a compare-and-swap, so a
   * re-run or a subscription already past `from` moves and audits nothing.
   */
  private async move(
    id: string,
    from: SubscriptionStatus,
    to: SubscriptionStatus,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    assertSubscriptionMove(requestContext.principal(), from, to);
    const count = await this.subscriptions.transition(id, [from], to, tx);
    if (count !== 1) return;
    await this.audit.record(
      {
        action: "update",
        entityType: "subscription",
        entityId: id,
        before: { status: from },
        after: { status: to },
      },
      tx,
    );
  }

  private systemContext(): RequestContext {
    return { requestId: randomUUID(), ip: null, principal: SYSTEM_PRINCIPAL, access: null };
  }
}
