import { Injectable } from "@nestjs/common";
import { errors, type SubscriptionView } from "@ampm/core";
import { hasTransition } from "@ampm/policy";

import { PrismaService } from "../../../db/prisma.service.js";
import type { SubscriptionStatus } from "../../../generated/prisma/client.js";
import { AuditService } from "../../../policy/audit.service.js";
import { type Principal, staffId } from "../../../policy/principal.types.js";
import { PaymentAttemptsService } from "./payment-attempts.service.js";
import { assertSubscriptionMove } from "./subscription-moves.js";
import { SubscriptionNotices } from "./subscription-notices.js";
import { type SubscriptionMoveData, SubscriptionsRepository } from "./subscriptions.repository.js";
import { toSubscriptionView } from "./subscriptions.view.js";

/** One staff move: where it goes, what it writes, and who hears of it (Flow 12). */
interface Move {
  readonly to: SubscriptionStatus;
  readonly verb: string;
  readonly data: SubscriptionMoveData;
  readonly reason: string | null;
  readonly notice: string;
  readonly finance: boolean;
}

/**
 * Staff moves of a subscription's status (W3 slice 3a, D-214): suspend and resume (SA, FA), cancel
 * (SA, SM). A move the subscription's status rules out is a 409; one this principal may not make is a
 * 403 (permission-matrix §7, through `assertSubscriptionMove`). The move is a compare-and-swap with its
 * audit in one transaction, carrying the reason; then the client logins, the account's Sales and, for a
 * suspension or its end, Finance are told (Flow 12), and the client's entitlements are re-read.
 */
@Injectable()
export class SubscriptionStatusService {
  constructor(
    private readonly subscriptions: SubscriptionsRepository,
    private readonly attempts: PaymentAttemptsService,
    private readonly notices: SubscriptionNotices,
    private readonly audit: AuditService,
    private readonly prisma: PrismaService,
  ) {}

  suspend(id: string, reason: string, principal: Principal): Promise<SubscriptionView> {
    const data = { suspendedAt: new Date(), suspendReason: reason };
    const notice = "subscription.suspended";
    return this.move(id, principal, {
      to: "suspended",
      verb: "suspended",
      data,
      reason,
      notice,
      finance: true,
    });
  }

  resume(id: string, principal: Principal): Promise<SubscriptionView> {
    const data = { suspendedAt: null, suspendReason: null };
    const notice = "subscription.resumed";
    return this.move(id, principal, {
      to: "active",
      verb: "resumed",
      data,
      reason: null,
      notice,
      finance: true,
    });
  }

  cancel(id: string, reason: string, principal: Principal): Promise<SubscriptionView> {
    const data = { cancelledAt: new Date(), cancelReason: reason };
    const notice = "subscription.cancelled";
    return this.move(id, principal, {
      to: "cancelled",
      verb: "cancelled",
      data,
      reason,
      notice,
      finance: false,
    });
  }

  private async move(id: string, principal: Principal, move: Move): Promise<SubscriptionView> {
    const sub = await this.subscriptions.findById(id);
    if (!sub) throw errors.notFound("No such subscription");
    // Resuming is only ever from a suspension: the matrix's suspended → active, never a new term.
    const rightStart = move.verb !== "resumed" || sub.status === "suspended";
    if (!rightStart || !hasTransition("subscription", sub.status, move.to)) {
      throw errors.conflict(`A ${sub.status} subscription cannot be ${move.verb}`);
    }
    assertSubscriptionMove(principal, sub.status, move.to);
    const actorId = staffId(principal);
    await this.prisma.$transaction(async (tx) => {
      const data = { ...move.data, updatedBy: actorId };
      const count = await this.subscriptions.transition(id, [sub.status], move.to, tx, data);
      if (count !== 1) throw errors.conflict("The subscription changed meanwhile; reload it");
      if (move.to === "cancelled") await this.attempts.closeOpen(id, tx);
      await this.audit.record(
        {
          action: "update",
          entityType: "subscription",
          entityId: id,
          before: { status: sub.status },
          after: { status: move.to, ...(move.reason ? { reason: move.reason } : {}) },
        },
        tx,
      );
    });
    await this.notices.afterChange(sub.accountId, move.notice, {
      invalidate: true,
      finance: move.finance,
      actorId,
    });
    const updated = await this.subscriptions.findById(id);
    if (!updated) throw errors.notFound("No such subscription");
    return toSubscriptionView(updated);
  }
}
