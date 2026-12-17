import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../../db/prisma.service.js";
import type { AuditAction, ActorType, Prisma } from "../../../generated/prisma/client.js";

/** One audit row of a subscription, with its actor's name and kind, for the history (TW-14). */
export interface SubscriptionHistoryRow {
  readonly id: string;
  readonly occurredAt: Date;
  readonly action: AuditAction;
  readonly actorType: ActorType;
  readonly actor: { readonly name: string; readonly userType: string } | null;
  readonly beforeJson: Prisma.JsonValue;
  readonly afterJson: Prisma.JsonValue;
}

/** The newest entries shown: a subscription moves a handful of times in its term. */
const HISTORY_LIMIT = 100;

/**
 * A subscription's own audit rows (TW-14, D-216), newest first. The view keeps only the status, the
 * reason and the end date from them; the audit log as a whole stays the Super Admin's.
 */
@Injectable()
export class SubscriptionHistoryRepository {
  constructor(private readonly prisma: PrismaService) {}

  entries(subscriptionId: string): Promise<SubscriptionHistoryRow[]> {
    return this.prisma.auditEvent.findMany({
      where: { entityType: "subscription", entityId: subscriptionId },
      orderBy: { occurredAt: "desc" },
      take: HISTORY_LIMIT,
      select: {
        id: true,
        occurredAt: true,
        action: true,
        actorType: true,
        actor: { select: { name: true, userType: true } },
        beforeJson: true,
        afterJson: true,
      },
    });
  }
}
