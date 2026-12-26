import { Injectable } from "@nestjs/common";
import { formatDay, indiaDay } from "@ampm/core";

import { GuestRecord, type Held, type HeldGuest } from "../../../common/guest-record.js";
import { PrismaService } from "../../../db/prisma.service.js";
import type { GuestMessageChannel, GuestMessageStatus } from "../../../generated/prisma/client.js";

const CHANNELS: Readonly<Record<GuestMessageChannel, string>> = {
  whatsapp: "on WhatsApp",
  email: "by email",
};

const BECAME: Readonly<Record<GuestMessageStatus, string>> = {
  waiting: "Not sent yet",
  sending: "On its way",
  by_hand: "Not sent yet",
  sent: "Sent",
  delivered: "Arrived",
  failed: "Did not arrive",
  cancelled: "Not sent",
};

/**
 * What was sent to a guest's household (D-394): `invitation_recipients` holds ids and days, and neither an address nor
 * the words, so there is nothing to take off it.
 */
@Injectable()
export class GuestMessagesRecord extends GuestRecord {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async held({ projectId, householdId }: HeldGuest): Promise<Held> {
    const rows = await this.prisma.invitationRecipient.findMany({
      where: { projectId, familyGroupId: householdId, deletedAt: null },
      orderBy: { createdAt: "asc" },
      select: {
        channel: true,
        status: true,
        sentAt: true,
        createdAt: true,
        batch: { select: { invitation: { select: { title: true } } } },
      },
    });
    const facts = rows.map(({ channel, status, sentAt, createdAt, batch }) => ({
      label: `${batch.invitation.title}, ${CHANNELS[channel]}`,
      value: `${BECAME[status]}, ${formatDay(indiaDay(sentAt ?? createdAt))}`,
    }));
    return { parts: [{ title: "What we sent your household", facts }] };
  }

  /** Nothing here says who somebody was. */
  erase(): Promise<void> {
    return Promise.resolve();
  }
}
