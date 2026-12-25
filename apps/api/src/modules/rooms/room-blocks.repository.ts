import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

type Tx = Prisma.TransactionClient;

/** What AMPM itself pays is not among these: `rates` reads it. */
const BLOCK = {
  id: true,
  hotelId: true,
  dateFrom: true,
  dateTo: true,
  roomsBlocked: true,
  roomsReleased: true,
  releaseDeadline: true,
  clientRateAmount: true,
  status: true,
  internalNotes: true,
  category: { select: { id: true, name: true, maxOccupancy: true } },
} as const satisfies Prisma.RoomBlockSelect;

export type RoomBlockRow = Prisma.RoomBlockGetPayload<{ select: typeof BLOCK }>;

const RATE = { id: true, internalRateAmount: true } as const satisfies Prisma.RoomBlockSelect;
export type RoomRateRow = Prisma.RoomBlockGetPayload<{ select: typeof RATE }>;

/** Rooms as they are written; the hotel is always the one their category is of. */
export type RoomBlockData = Pick<
  Prisma.RoomBlockUncheckedCreateInput,
  | "hotelId"
  | "roomCategoryId"
  | "dateFrom"
  | "dateTo"
  | "roomsBlocked"
  | "releaseDeadline"
  | "clientRateAmount"
  | "status"
  | "internalNotes"
> & { readonly roomsReleased: number };

/** Rooms that go back soon, of a wedding whose team has not been told. */
const DUE = { id: true, projectId: true, roomsBlocked: true, roomsReleased: true } as const;
export type DueRooms = Prisma.RoomBlockGetPayload<{ select: typeof DUE }>;

/** Queries on `room_blocks`. The caller has shown that it reaches the wedding. */
@Injectable()
export class RoomBlocksRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** What the wedding's hotels hold for it, by the first night. */
  list(projectId: string, tx: Tx = this.prisma): Promise<RoomBlockRow[]> {
    return tx.roomBlock.findMany({
      where: { projectId, deletedAt: null },
      orderBy: [{ dateFrom: "asc" }, { category: { name: "asc" } }, { id: "asc" }],
      select: BLOCK,
    });
  }

  find(projectId: string, id: string, tx: Tx): Promise<RoomBlockRow | null> {
    return tx.roomBlock.findFirst({ where: { id, projectId, deletedAt: null }, select: BLOCK });
  }

  count(projectId: string, tx: Tx): Promise<number> {
    return tx.roomBlock.count({ where: { projectId, deletedAt: null } });
  }

  async create(
    projectId: string,
    block: RoomBlockData,
    createdBy: string,
    tx: Tx,
  ): Promise<string> {
    const data = { projectId, ...block, createdBy };
    const { id } = await tx.roomBlock.create({ data, select: { id: true } });
    return id;
  }

  /** `isAskedAgain`: they go back on another day, so the team is told again. */
  async update(
    id: string,
    block: RoomBlockData,
    { actorId, isAskedAgain }: { readonly actorId: string; readonly isAskedAgain: boolean },
    tx: Tx,
  ): Promise<void> {
    const again = isAskedAgain ? { releaseRemindedAt: null } : {};
    await tx.roomBlock.update({ where: { id }, data: { ...block, ...again, updatedBy: actorId } });
  }

  /** RESTRICTED-FINANCE: what AMPM pays for each, where somebody wrote it down. */
  rates(projectId: string): Promise<RoomRateRow[]> {
    return this.prisma.roomBlock.findMany({
      where: { projectId, deletedAt: null, internalRateAmount: { not: null } },
      orderBy: [{ dateFrom: "asc" }, { id: "asc" }],
      select: RATE,
    });
  }

  rate(projectId: string, id: string, tx: Tx): Promise<RoomRateRow | null> {
    return tx.roomBlock.findFirst({ where: { id, projectId, deletedAt: null }, select: RATE });
  }

  async setRate(
    id: string,
    internalRateAmount: string | null,
    updatedBy: string,
    tx: Tx,
  ): Promise<void> {
    await tx.roomBlock.update({ where: { id }, data: { internalRateAmount, updatedBy } });
  }

  /** Rooms still held that go back between two days, whose team has not heard of it, on weddings under way. */
  dueBack(from: Date, to: Date): Promise<DueRooms[]> {
    return this.prisma.roomBlock.findMany({
      where: {
        deletedAt: null,
        status: { not: "requested" },
        releaseDeadline: { gte: from, lte: to },
        releaseRemindedAt: null,
        project: { deletedAt: null, status: { notIn: ["on_hold", "closed"] } },
      },
      orderBy: [{ projectId: "asc" }, { id: "asc" }],
      select: DUE,
    });
  }

  /** Marks them as told of. False when another run did first. */
  async claimReminder(ids: readonly string[], now: Date): Promise<boolean> {
    const { count } = await this.prisma.roomBlock.updateMany({
      where: { id: { in: [...ids] }, releaseRemindedAt: null },
      data: { releaseRemindedAt: now },
    });
    return count > 0;
  }

  /** What is still held for a wedding, or by one of its hotels, for whoever looks again at a large change. */
  async standing(
    projectId: string,
    tx: Tx,
  ): Promise<{ rooms: number; hotelName: string; createdBy: string | null }[]> {
    const rows = await tx.roomBlock.findMany({
      where: { projectId, deletedAt: null },
      orderBy: [{ dateFrom: "asc" }, { id: "asc" }],
      select: {
        roomsBlocked: true,
        roomsReleased: true,
        createdBy: true,
        projectHotel: { select: { hotel: { select: { name: true } } } },
      },
    });
    return rows
      .map(({ roomsBlocked, roomsReleased, createdBy, projectHotel }) => ({
        rooms: roomsBlocked - roomsReleased,
        hotelName: projectHotel.hotel.name,
        createdBy,
      }))
      .filter(({ rooms }) => rooms > 0);
  }
}
