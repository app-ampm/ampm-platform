import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

type Tx = Prisma.TransactionClient;

const ITEM = {
  id: true,
  functionId: true,
  what: true,
  place: true,
  foundOn: true,
  keptAt: true,
  status: true,
  ownerId: true,
  owner: { select: { firstName: true, lastName: true, household: { select: { name: true } } } },
  ownerName: true,
  outcome: true,
  settledAt: true,
  finder: { select: { name: true } },
  version: true,
} as const satisfies Prisma.LostItemSelect;

export type LostItemRow = Prisma.LostItemGetPayload<{ select: typeof ITEM }>;

/** What the team writes of one. */
export type LostItemData = Pick<
  Prisma.LostItemUncheckedCreateInput,
  "functionId" | "what" | "place" | "foundOn" | "keptAt"
>;
/** Where one stands, with all that goes with it: the database holds each to the status. */
export type LostItemStand = Pick<
  LostItemRow,
  "status" | "ownerId" | "ownerName" | "outcome" | "settledAt"
>;

export interface LostItemAt {
  readonly projectId: string;
  readonly itemId: string;
}

/** Queries on `lost_and_found_items`. The caller has shown that it reaches the wedding. */
@Injectable()
export class LostPropertyRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** What waits first, then what is settled; the last found first in each. */
  list(projectId: string): Promise<LostItemRow[]> {
    return this.prisma.lostItem.findMany({
      where: { projectId, deletedAt: null },
      orderBy: [
        { settledAt: { sort: "desc", nulls: "first" } },
        { foundOn: "desc" },
        { id: "desc" },
      ],
      select: ITEM,
    });
  }

  find({ projectId, itemId }: LostItemAt, tx: Tx = this.prisma): Promise<LostItemRow | null> {
    return tx.lostItem.findFirst({
      where: { id: itemId, projectId, deletedAt: null },
      select: ITEM,
    });
  }

  count(projectId: string, tx: Tx): Promise<number> {
    return tx.lostItem.count({ where: { projectId, deletedAt: null } });
  }

  /** What still waits or is known to be somebody's: what keeps a wedding from closing (AC-15.2). */
  async open(projectId: string, tx: Tx = this.prisma): Promise<{ id: string; name: string }[]> {
    const rows = await tx.lostItem.findMany({
      where: { projectId, deletedAt: null, status: { in: ["logged", "claimed"] } },
      orderBy: { id: "asc" },
      select: { id: true, what: true },
    });
    return rows.map(({ id, what }) => ({ id, name: what }));
  }

  async isOnGuestList(projectId: string, guestId: string, tx: Tx): Promise<boolean> {
    const where = { id: guestId, projectId, deletedAt: null };
    return (await tx.guest.count({ where })) === 1;
  }

  async add(projectId: string, item: LostItemData, by: string, tx: Tx): Promise<string> {
    const data = { projectId, ...item, foundBy: by, createdBy: by };
    return (await tx.lostItem.create({ data, select: { id: true } })).id;
  }

  /** Changes one and counts its version up. The wedding is held, so nothing comes in between. */
  async update(
    id: string,
    patch: Partial<LostItemData & LostItemStand>,
    by: string,
    tx: Tx,
  ): Promise<void> {
    const data = { ...patch, updatedBy: by, version: { increment: 1 } };
    await tx.lostItem.update({ where: { id }, data });
  }
}
