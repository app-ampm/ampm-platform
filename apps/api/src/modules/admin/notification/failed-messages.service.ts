import { Injectable } from "@nestjs/common";
import type { FailedMessage } from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import { sendGuestNotificationJob, sendNotificationJob } from "./notification-sender.service.js";

/** The jobs that send messages: what becomes of each is on the message itself. */
export const SEND_JOB_NAMES: ReadonlySet<string> = new Set([
  sendNotificationJob.name,
  sendGuestNotificationJob.name,
]);

const NEWEST = 50;

/** The messages that did not arrive, for the Super Admin's list of what failed (D-452). It never says where one went. */
@Injectable()
export class FailedMessages {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * The newest of those written since then, and how many there are in all.
   *
   * @example
   * const { newest, count } = await failedMessages.since(thirtyDaysAgo);
   */
  async since(since: Date): Promise<{ readonly newest: FailedMessage[]; readonly count: number }> {
    const where = { status: "failed", createdAt: { gte: since } } as const;
    const [rows, count] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: NEWEST,
        select: {
          ...{ id: true, templateKey: true, channel: true },
          ...{ recipientType: true, recipientId: true, createdAt: true, sentAt: true },
        },
      }),
      this.prisma.notification.count({ where }),
    ]);
    const names = await this.namesOf(
      rows.filter((row) => row.recipientType === "user").map((row) => row.recipientId),
    );
    const newest = rows.map(({ id, templateKey, channel, recipientType, ...row }) => ({
      ...{ id, templateKey, channel, recipientType },
      to: names.get(row.recipientId) ?? null,
      writtenAt: row.createdAt.toISOString(),
      hadLeft: row.sentAt !== null,
    }));
    return { newest, count };
  }

  private async namesOf(ids: readonly string[]): Promise<ReadonlyMap<string, string>> {
    const users = await this.prisma.user.findMany({
      where: { id: { in: [...new Set(ids)] }, deletedAt: null },
      select: { id: true, name: true },
    });
    return new Map(users.map(({ id, name }) => [id, name]));
  }
}
