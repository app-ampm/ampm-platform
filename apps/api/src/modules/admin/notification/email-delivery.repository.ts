import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../../db/prisma.service.js";
import type { EmailSuppressionReason } from "../../../generated/prisma/client.js";
import { NotificationFollowers, type NotificationMove } from "./notification-followers.js";
import { normaliseAddress } from "./resend-events.js";

/**
 * The forms a Message-ID may be stored in: the SMTP send keeps nodemailer's `<id@host>`, and a report
 * may give it with or without the angle brackets.
 */
export function providerRefsFor(messageId: string): string[] {
  const bare = messageId.trim().replace(/^<(.*)>$/, "$1");
  return [bare, `<${bare}>`];
}

/** What a delivery report does to its notification row. */
export type RowChange = "delivered" | "failed";

/**
 * Email delivery reports (W2 slice 2d, D-213): the suppression list of addresses AMPM no longer emails,
 * and moving an email notification's row by the provider reference its send returned.
 */
@Injectable()
export class EmailDeliveryRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly followers: NotificationFollowers,
  ) {}

  /** Adds each address once; one already on the list keeps its first reason. Answers how many were new. */
  async suppress(
    addresses: readonly string[],
    reason: EmailSuppressionReason,
    webhookEventId: string,
  ): Promise<number> {
    const unique = [...new Set(addresses.map(normaliseAddress).filter((address) => address))];
    if (unique.length === 0) return 0;
    const result = await this.prisma.emailSuppression.createMany({
      data: unique.map((address) => ({ address, reason, webhookEventId })),
      skipDuplicates: true,
    });
    return result.count;
  }

  /**
   * Moves the email row(s) the report is about: `delivered` from `sent` (with the time), `failed` from
   * `sent` or `delivered`. A row already further on, or none at all, is left as it is. Answers how many
   * moved; whoever follows them is told in the same transaction.
   */
  markByProviderRef(messageId: string, change: RowChange, at: Date): Promise<number> {
    const isDelivered = change === "delivered";
    const move: NotificationMove = isDelivered
      ? { to: "delivered", at }
      : { to: "failed", why: "bounced" };
    return this.prisma.$transaction(async (tx) => {
      const moved = await tx.notification.updateManyAndReturn({
        where: {
          providerRef: { in: providerRefsFor(messageId) },
          channel: "email",
          status: isDelivered ? "sent" : { in: ["sent", "delivered"] },
        },
        data: isDelivered ? { status: "delivered", deliveredAt: at } : { status: "failed" },
        select: { templateKey: true, entityType: true, entityId: true },
      });
      for (const row of moved) await this.followers.of(row.templateKey)?.(row, move, tx);
      return moved.length;
    });
  }
}
