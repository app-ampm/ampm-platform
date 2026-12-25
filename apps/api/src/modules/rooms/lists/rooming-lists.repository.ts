import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../../db/prisma.service.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { StoredRooms } from "./listed-rooms.js";

type Tx = Prisma.TransactionClient;

const PERSON = { select: { id: true, name: true } } as const;
const LIST = {
  id: true,
  hotelId: true,
  rooms: true,
  roomCount: true,
  guestCount: true,
  takenAt: true,
  taker: PERSON,
  givenTo: true,
  givenAt: true,
  giver: PERSON,
} as const satisfies Prisma.RoomingListSelect;

export type RoomingListRow = Prisma.RoomingListGetPayload<{ select: typeof LIST }>;

export interface NewRoomingList {
  readonly projectId: string;
  readonly hotelId: string;
  readonly rooms: StoredRooms;
  readonly roomCount: number;
  readonly guestCount: number;
  readonly takenAt: Date;
  readonly takenBy: string;
}

/** Queries on `rooming_lists`. The caller has shown that it reaches the wedding. */
@Injectable()
export class RoomingListsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Every list of a wedding, the last taken first. */
  list(projectId: string): Promise<RoomingListRow[]> {
    return this.prisma.roomingList.findMany({
      where: { projectId, deletedAt: null },
      orderBy: [{ takenAt: "desc" }, { id: "desc" }],
      select: LIST,
    });
  }

  async add(list: NewRoomingList, tx: Tx): Promise<string> {
    const data = { ...list, createdBy: list.takenBy };
    const { id } = await tx.roomingList.create({ data, select: { id: true } });
    return id;
  }

  /** Which hotel a list is for, and whether that has it by now; null for one that is not this wedding's. */
  find(projectId: string, id: string, tx: Tx) {
    return tx.roomingList.findFirst({
      where: { id, projectId, deletedAt: null },
      select: { hotelId: true, givenAt: true },
    });
  }

  /** Writes down who has it. False when somebody did before. */
  async give(
    id: string,
    { givenTo, givenBy }: { readonly givenTo: string; readonly givenBy: string },
    tx: Tx,
  ): Promise<boolean> {
    const { count } = await tx.roomingList.updateMany({
      where: { id, givenAt: null },
      data: { givenTo, givenBy, givenAt: new Date(), updatedBy: givenBy },
    });
    return count > 0;
  }
}
