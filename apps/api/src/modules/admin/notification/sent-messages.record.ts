import { Injectable } from "@nestjs/common";
import { formatDay, indiaDay } from "@ampm/core";

import {
  type GuestErasure,
  GuestRecord,
  type Held,
  type HeldGuest,
} from "../../../common/guest-record.js";
import { PrismaService } from "../../../db/prisma.service.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { SentMessages } from "./sent-messages.service.js";

/**
 * What the sending itself keeps of a message to a guest (D-394): `notifications`, whose words and address go as soon as it
 * is sent, or on WhatsApp within a day of it (D-439), and the mail provider's reports on it in `webhook_events`, which name the address it was sent to. An address
 * that refused AMPM's mail stays on the list of those it never writes to again (`email_suppressions`), by no name.
 */
@Injectable()
export class SentMessagesRecord extends GuestRecord {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sent: SentMessages,
  ) {
    super();
  }

  async held({ guestId }: HeldGuest): Promise<Held> {
    const rows = await this.prisma.notification.findMany({
      where: { recipientType: "guest", recipientId: guestId },
      orderBy: { createdAt: "asc" },
      select: { channel: true, createdAt: true },
    });
    const facts = rows.map(({ channel, createdAt }) => ({
      label: `Sent to you on ${formatDay(indiaDay(createdAt))}`,
      value: channel === "whatsapp" ? "On WhatsApp" : "By email",
    }));
    return { parts: [{ title: "In our sending log", facts }] };
  }

  erase({ people }: GuestErasure, tx: Prisma.TransactionClient): Promise<void> {
    const recipientId = { in: people.map(({ guestId }) => guestId) };
    return this.sent.forget({ recipientType: "guest", recipientId }, tx);
  }
}
