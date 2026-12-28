import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../../db/prisma.service.js";
import { Prisma } from "../../../generated/prisma/client.js";
import { NotificationFollowers, type NotificationMove } from "./notification-followers.js";
import {
  NotificationRepository,
  type NewNotification,
  type NotificationRow,
} from "./notification.repository.js";

/** What a failure came to: whether it moved the row, and the email that goes in its place. */
export interface FailedMessage {
  readonly hasMoved: boolean;
  readonly email: NotificationRow | null;
}

/**
 * Moves the row of a WhatsApp message by Meta's report on it (D-439). Only one that still stands at `sent` moves, so a
 * report that comes twice, late or in the wrong order changes nothing. Whatever was kept of its words goes with the move,
 * and whoever follows it is told in the same transaction.
 */
@Injectable()
export class WhatsappDeliveryRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationRepository,
    private readonly followers: NotificationFollowers,
  ) {}

  /** The message a report is about; null when AMPM's records hold none. */
  find(providerRef: string): Promise<NotificationRow | null> {
    return this.prisma.notification.findFirst({ where: { providerRef, channel: "whatsapp" } });
  }

  /** It arrived. Answers whether the row moved. */
  arrived(row: NotificationRow, at: Date): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const hasMoved = await this.leaveSent(row, { status: "delivered", deliveredAt: at }, tx);
      if (hasMoved) await this.tell(row, { to: "delivered", at }, tx);
      return hasMoved;
    });
  }

  /** It could not be delivered. The email in its place is written down with the failure, so there is never one of the two alone. */
  failed(row: NotificationRow, instead: NewNotification | null, now: Date): Promise<FailedMessage> {
    return this.prisma.$transaction(async (tx) => {
      if (!(await this.leaveSent(row, { status: "failed" }, tx))) {
        return { hasMoved: false, email: null };
      }
      const email = instead ? await this.notifications.create(instead, tx) : null;
      await this.tell(
        row,
        email ? { to: "rerouted", cameBackAt: now } : { to: "failed", why: "refused" },
        tx,
      );
      return { hasMoved: true, email };
    });
  }

  /** The email that went in the place of a failed message and was not sent yet; null when there is none. */
  unsentEmail(row: NotificationRow): Promise<NotificationRow | null> {
    const { recipientType, recipientId, templateKey, entityType, entityId } = row;
    return this.prisma.notification.findFirst({
      where: {
        ...{ recipientType, recipientId, templateKey, entityType, entityId },
        ...{ channel: "email", status: "queued", createdAt: { gte: row.sentAt ?? row.createdAt } },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  /** Takes away the words of messages sent before `before` that nobody reported on. Answers how many there were. */
  async forgetWords(before: Date): Promise<number> {
    const { count } = await this.prisma.notification.updateMany({
      where: {
        channel: "whatsapp",
        status: "sent",
        sentAt: { lt: before },
        data: { not: Prisma.DbNull },
      },
      data: { data: Prisma.DbNull },
    });
    return count;
  }

  private async leaveSent(
    { id }: NotificationRow,
    to: Prisma.NotificationUpdateManyMutationInput,
    tx: Prisma.TransactionClient,
  ): Promise<boolean> {
    const { count } = await tx.notification.updateMany({
      where: { id, status: "sent" },
      data: { ...to, data: Prisma.DbNull },
    });
    return count > 0;
  }

  private async tell(
    row: NotificationRow,
    move: NotificationMove,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await this.followers.of(row.templateKey)?.(row, move, tx);
  }
}
