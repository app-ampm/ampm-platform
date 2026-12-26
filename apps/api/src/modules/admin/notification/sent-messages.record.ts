import { Injectable } from "@nestjs/common";
import { formatDay, indiaDay } from "@ampm/core";

import {
  type GuestErasure,
  GuestRecord,
  type Held,
  type HeldGuest,
} from "../../../common/guest-record.js";
import { PrismaService } from "../../../db/prisma.service.js";
import { Prisma } from "../../../generated/prisma/client.js";
import { providerRefsFor } from "./email-delivery.repository.js";

type Tx = Prisma.TransactionClient;

/**
 * What the sending itself keeps of a message to a guest (D-394): `notifications`, whose words and address go as soon as it
 * is sent, and the mail provider's reports on it in `webhook_events`, which name the address it was sent to. An address
 * that refused AMPM's mail stays on the list of those it never writes to again (`email_suppressions`), by no name.
 */
@Injectable()
export class SentMessagesRecord extends GuestRecord {
  constructor(private readonly prisma: PrismaService) {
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

  async erase({ people }: GuestErasure, tx: Tx): Promise<void> {
    const rows = await tx.notification.updateManyAndReturn({
      where: { recipientType: "guest", recipientId: { in: people.map(({ guestId }) => guestId) } },
      data: { data: Prisma.DbNull, recipientAddress: null },
      select: { providerRef: true },
    });
    const refs = rows.flatMap(({ providerRef }) =>
      providerRef ? providerRefsFor(providerRef) : [],
    );
    if (refs.length === 0) return;
    await tx.$executeRaw`
      UPDATE webhook_events SET payload = jsonb_set(payload, '{data,to}', '[]'::jsonb)
      WHERE provider = 'resend' AND payload -> 'data' ->> 'message_id' = ANY(${refs}::text[])`;
  }
}
