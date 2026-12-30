import { Injectable } from "@nestjs/common";
import { formatDay, type LostItemStatus } from "@ampm/core";

import {
  ERASED,
  GuestRecord,
  type GuestErasure,
  type Held,
  type HeldGuest,
  type WeddingErasure,
} from "../../common/guest-record.js";
import { PrismaService } from "../../db/prisma.service.js";
import { isoDay } from "../../db/stored-times.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { fullName } from "../guests/guest-name.js";

const BACK: Partial<Record<LostItemStatus, string>> = {
  claimed: "We are keeping it for you",
  returned: "You have it back",
};

/** The owner somebody typed by this name. */
const typedAs = (name: string) => ({
  ownerId: null,
  ownerName: { equals: name, mode: "insensitive" as const },
});

/** An owner somebody typed, whom the list was not asked about. */
const TYPED = {
  ownerId: null,
  ownerName: { not: ERASED },
} as const satisfies Prisma.LostItemWhereInput;

/**
 * Whose something that was found is (D-425): `lost_and_found_items`. The thing stays on the list when its owner is
 * erased, and is then nobody's by name. An owner who was typed counts as the guest of that name.
 */
@Injectable()
export class LostPropertyRecord extends GuestRecord {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async held({ projectId, guestId }: HeldGuest): Promise<Held> {
    const guest = await this.prisma.guest.findFirst({
      where: { id: guestId, projectId, erasedAt: null },
      select: { firstName: true, lastName: true },
    });
    const theirs = guest ? [{ ownerId: guestId }, typedAs(fullName(guest))] : [];
    const rows = await this.prisma.lostItem.findMany({
      where: { projectId, deletedAt: null, OR: theirs },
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
    const theirs = [
      { ownerId: { in: people.map(({ guestId }) => guestId) } },
      ...people.map(({ name }) => typedAs(name)),
    ];
    await tx.lostItem.updateMany({
      where: { projectId, OR: theirs },
      data: { ownerId: null, ownerName: ERASED, updatedBy: by },
    });
  }

  override async leftIn(projectId?: string): Promise<readonly string[]> {
    const rows = await this.prisma.lostItem.findMany({
      where: { ...TYPED, ...(projectId === undefined ? {} : { projectId }) },
      distinct: ["projectId"],
      select: { projectId: true },
    });
    return rows.map((row) => row.projectId);
  }

  override async eraseLeft(
    { projectId, by }: WeddingErasure,
    tx: Prisma.TransactionClient,
  ): Promise<number> {
    const { count } = await tx.lostItem.updateMany({
      where: { ...TYPED, projectId },
      data: { ownerName: ERASED, updatedBy: by },
    });
    return count;
  }
}
