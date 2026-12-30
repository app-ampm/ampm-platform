import { Injectable } from "@nestjs/common";
import { NOTIFICATION_TOPICS, type OwnNotificationQuery } from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import type { NotificationPage, NotificationRow } from "./notification.repository.js";

/**
 * A user's own inbox (W2, D-209): the in-app notices addressed to them once delivered, newest first.
 * A queued row is not in it yet (delivery follows within seconds) and a failed one never is; security
 * messages (`auth.*`, D-147) are never anyone's feed. Unread is `delivered`, read is `read`.
 */
function inboxOf(userId: string) {
  return {
    recipientType: "user" as const,
    recipientId: userId,
    channel: "in_app" as const,
    NOT: { templateKey: { startsWith: "auth." } },
  };
}

/**
 * The own-inbox queries of `notifications`, always scoped to the caller's user id. Kept apart from the
 * delivery repository so the send pipeline's contract does not grow. `notifications` is partitioned
 * (composite PK id + created_at), so an id alone is matched with `updateMany`, and pages use an id range
 * on the time-ordered uuid v7 id rather than a Prisma cursor.
 */
@Injectable()
export class OwnNotificationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    userId: string,
    { limit, cursor, unread, topic }: OwnNotificationQuery,
  ): Promise<NotificationPage> {
    const kind = NOTIFICATION_TOPICS.find(({ key }) => key === topic);
    const rows = await this.prisma.notification.findMany({
      where: {
        ...inboxOf(userId),
        status: { in: unread ? ["delivered"] : ["delivered", "read"] },
        ...(kind ? { templateKey: { in: [...kind.eventTypes] } } : {}),
        ...(cursor ? { id: { lt: cursor } } : {}),
      },
      orderBy: { id: "desc" },
      take: limit + 1,
    });
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    return { rows: page, nextCursor: hasMore ? (page[page.length - 1]?.id ?? null) : null };
  }

  countUnread(userId: string): Promise<number> {
    return this.prisma.notification.count({ where: { ...inboxOf(userId), status: "delivered" } });
  }

  /** The caller's own delivered or read notice, or null when it is not in their inbox. */
  find(userId: string, id: string): Promise<NotificationRow | null> {
    return this.prisma.notification.findFirst({
      where: { ...inboxOf(userId), id, status: { in: ["delivered", "read"] } },
    });
  }

  /** Mark one unread notice read; a notice already read is left as it is. */
  async markRead(userId: string, id: string): Promise<void> {
    await this.prisma.notification.updateMany({
      where: { ...inboxOf(userId), id, status: "delivered" },
      data: { status: "read" },
    });
  }

  /** Mark every unread notice read; returns how many moved. */
  async markAllRead(userId: string): Promise<number> {
    const { count } = await this.prisma.notification.updateMany({
      where: { ...inboxOf(userId), status: "delivered" },
      data: { status: "read" },
    });
    return count;
  }
}
