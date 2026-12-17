import { Injectable } from "@nestjs/common";
import {
  errors,
  type SubscriptionExtendRequest,
  type SubscriptionHistory,
  type SubscriptionView,
} from "@ampm/core";
import { canExtendSubscription } from "@ampm/policy";

import { PrismaService } from "../../../db/prisma.service.js";
import type { SubscriptionStatus } from "../../../generated/prisma/client.js";
import { AuditService } from "../../../policy/audit.service.js";
import { type Principal, staffId, toPolicyPrincipal } from "../../../policy/principal.types.js";
import { ConfigService } from "../../admin/config/config.service.js";
import { SubscriptionHistoryRepository } from "./subscription-history.repository.js";
import { toSubscriptionHistoryEntry } from "./subscription-history.view.js";
import { assertSubscriptionMove } from "./subscription-moves.js";
import { SubscriptionNotices } from "./subscription-notices.js";
import { SubscriptionsRepository } from "./subscriptions.repository.js";
import { toSubscriptionView } from "./subscriptions.view.js";

const DAY_MS = 24 * 60 * 60 * 1000;
/** A subscription with a running term; any other has no end date to move, or is over. */
const EXTENDABLE: readonly SubscriptionStatus[] = ["active", "expiring", "suspended"];

/** One extension: the subscription as read, and where it goes. */
interface Change {
  readonly id: string;
  readonly from: SubscriptionStatus;
  readonly endsAt: Date;
  readonly to: SubscriptionStatus;
  readonly newEnd: Date;
  readonly actorId: string;
}

/**
 * TW-14's extension and history (W3 slice 3c, D-216). The Super Admin alone extends a subscription's
 * end date by whole days, with a reason; an expiring one carried past the notice period returns to
 * active (§7 line 402), so the client's "ends soon" clears. The write is a compare-and-swap on the
 * status and the end date with its audit in one transaction; then the client and Sales are told. The
 * history is the subscription's own audit rows, cut down to status, reason and end date.
 */
@Injectable()
export class SubscriptionExtensionService {
  constructor(
    private readonly subscriptions: SubscriptionsRepository,
    private readonly history: SubscriptionHistoryRepository,
    private readonly notices: SubscriptionNotices,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
    private readonly prisma: PrismaService,
  ) {}

  async extend(
    id: string,
    request: SubscriptionExtendRequest,
    principal: Principal,
    now: Date = new Date(),
  ): Promise<SubscriptionView> {
    if (!canExtendSubscription(toPolicyPrincipal(principal))) {
      throw errors.forbidden("Only the Super Admin can extend a subscription");
    }
    const sub = await this.subscriptions.findById(id);
    if (!sub) throw errors.notFound("No such subscription");
    const endsAt = sub.endsAt;
    if (!EXTENDABLE.includes(sub.status) || endsAt === null) {
      throw errors.conflict(`A ${sub.status} subscription cannot be extended`);
    }
    const newEnd = new Date(endsAt.getTime() + request.days * DAY_MS);
    const to = await this.statusAfter(sub.status, newEnd, now);
    if (to !== sub.status) assertSubscriptionMove(principal, sub.status, to);
    const actorId = staffId(principal);
    const change: Change = { id, from: sub.status, endsAt, to, newEnd, actorId };
    await this.write(change, request);
    await this.notices.afterChange(sub.accountId, "subscription.extended", {
      invalidate: to !== sub.status,
      actorId,
    });
    return this.view(id);
  }

  async historyOf(id: string): Promise<SubscriptionHistory> {
    if (!(await this.subscriptions.findById(id))) throw errors.notFound("No such subscription");
    const rows = await this.history.entries(id);
    return { items: rows.map(toSubscriptionHistoryEntry) };
  }

  /** The compare-and-swap and its audit, carrying the days and the reason, in one transaction. */
  private async write(change: Change, request: SubscriptionExtendRequest): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const count = await this.subscriptions.extend(
        { id: change.id, status: change.from, endsAt: change.endsAt },
        { status: change.to, endsAt: change.newEnd, updatedBy: change.actorId },
        tx,
      );
      if (count !== 1) throw errors.conflict("The subscription changed meanwhile; reload it");
      await this.audit.record(
        {
          action: "update",
          entityType: "subscription",
          entityId: change.id,
          before: { status: change.from, endsAt: change.endsAt.toISOString() },
          after: {
            status: change.to,
            endsAt: change.newEnd.toISOString(),
            days: request.days,
            reason: request.reason,
          },
        },
        tx,
      );
    });
  }

  /** Expiring and now ending past the notice period: active again. Any other keeps its status. */
  private async statusAfter(
    status: SubscriptionStatus,
    newEnd: Date,
    now: Date,
  ): Promise<SubscriptionStatus> {
    if (status !== "expiring") return status;
    const { expiryNoticeDays } = await this.config.get("subscription.policy");
    return newEnd.getTime() > now.getTime() + expiryNoticeDays * DAY_MS ? "active" : "expiring";
  }

  private async view(id: string): Promise<SubscriptionView> {
    const updated = await this.subscriptions.findById(id);
    if (!updated) throw errors.notFound("No such subscription");
    return toSubscriptionView(updated);
  }
}
