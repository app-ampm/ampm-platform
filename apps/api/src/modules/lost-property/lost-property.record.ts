import { Injectable } from "@nestjs/common";
import { formatDay, type LostItemStatus } from "@ampm/core";

import {
  ERASED,
  GuestRecord,
  type GuestErasure,
  type Held,
  type HeldGuest,
} from "../../common/guest-record.js";
import { PrismaService } from "../../db/prisma.service.js";
import { isoDay } from "../../db/stored-times.js";
import type { Prisma } from "../../generated/prisma/client.js";

const BACK: Partial<Record<LostItemStatus, string>> = {
  claimed: "We are keeping it for you",
  returned: "You have it back",
};

/**
 * Whose something that was found is (D-425): `lost_and_found_items`. The thing stays on the list when its owner is
 * erased, and is then nobody's by name.
 */
@Injectable()
export class LostPropertyRecord extends GuestRecord {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async held({ projectId, guestId }: HeldGuest): Promise<Held> {
    const rows = await this.prisma.lostItem.findMany({
      where: { projectId, ownerId: guestId, deletedAt: null },
      orderBy: { id: "asc" },
      select: { what: true, foundOn: true, place: true, status: true },
    });
    const facts = rows.map(({ what, foundOn, place, status }) => ({
      label: what,
      value: [`Found on ${formatDay(isoDay(foundOn))}: ${place}`, BACK[status]]
        .filter(Boolean)
        .join(". "),
    }));
    return { parts: [{ title: "What you lost", facts }] };
  }

  async erase(
    { projectId, people, by }: GuestErasure,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.lostItem.updateMany({
      where: { projectId, ownerId: { in: people.map(({ guestId }) => guestId) } },
      data: { ownerId: null, ownerName: ERASED, updatedBy: by },
    });
  }
}
