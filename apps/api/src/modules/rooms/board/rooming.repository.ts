import { Injectable } from "@nestjs/common";
import { type RoomAllocationStatus } from "@ampm/core";

import { newId } from "../../../db/new-id.js";
import { PrismaService } from "../../../db/prisma.service.js";
import { isoDay } from "../../../db/stored-times.js";
import type { Prisma, TravelDirection } from "../../../generated/prisma/client.js";
import type { Answers } from "../../guests/guest-rows.js";
import { placedGuest } from "../../guests/who-comes.js";

type Tx = Prisma.TransactionClient;

/** A room as this reader sees it: whether its people still come is a right of its own (`answersInReach`). */
const seen = (answers: Answers) =>
  ({
    id: true,
    hotelId: true,
    wing: true,
    floor: true,
    roomNumber: true,
    checkInDate: true,
    checkOutDate: true,
    extraBeds: true,
    isStepFree: true,
    isApart: true,
    keptFor: true,
    notes: true,
    status: true,
    checkedInAt: true,
    checkedOutAt: true,
    category: { select: { id: true, name: true, maxOccupancy: true } },
    occupants: {
      where: { deletedAt: null },
      // Whose name the room is under, then the others as their household has them.
      orderBy: [
        { isPrimaryOccupant: "desc" },
        { guest: { isGroupPrimary: "desc" } },
        { guestId: "asc" },
      ],
      select: {
        guest: { select: placedGuest(answers) },
      },
    },
  }) as const satisfies Prisma.RoomAllocationSelect;

export type RoomRow = Prisma.RoomAllocationGetPayload<{ select: ReturnType<typeof seen> }>;

/** What the team writes of a room; its hotel is always the one its kind is of. */
export type RoomData = Pick<
  Prisma.RoomAllocationUncheckedCreateInput,
  | "hotelId"
  | "roomCategoryId"
  | "wing"
  | "floor"
  | "roomNumber"
  | "checkInDate"
  | "checkOutDate"
  | "extraBeds"
  | "isStepFree"
  | "isApart"
  | "keptFor"
  | "notes"
>;

/** One that was taken off the board is on no list and counts nowhere. */
const ON_BOARD = { deletedAt: null, status: { not: "cancelled" } } as const;
/** Who made a record and who changed it last, and when. */
const CHANGED = { createdBy: true, createdAt: true, updatedBy: true, updatedAt: true } as const;

export interface RoomPlace {
  readonly id: string;
  readonly hotelId: string;
  readonly categoryId: string;
  readonly wing: string | null;
  readonly number: string | null;
  readonly dates: { readonly from: Date; readonly to: Date };
  readonly isApart: boolean;
}

/** One way of one guest. */
export interface Journey {
  readonly guestId: string;
  readonly direction: TravelDirection;
  readonly day: string;
}

/** Queries on `room_allocations` and who is in them. The caller has shown that it reaches the wedding. */
@Injectable()
export class RoomingRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The rooms on a wedding's board, or those somebody of one household sleeps in. */
  list(
    projectId: string,
    answers: Answers,
    householdId?: string,
    tx: Tx = this.prisma,
  ): Promise<RoomRow[]> {
    const ofHome = householdId && {
      occupants: { some: { deletedAt: null, guest: { familyGroupId: householdId } } },
    };
    return tx.roomAllocation.findMany({
      where: { projectId, ...ON_BOARD, ...ofHome },
      select: seen(answers),
    });
  }

  /** These rooms of the wedding, whatever became of them. */
  some(
    projectId: string,
    ids: readonly string[],
    answers: Answers,
    tx: Tx = this.prisma,
  ): Promise<RoomRow[]> {
    const where = { projectId, id: { in: [...ids] }, deletedAt: null };
    return tx.roomAllocation.findMany({ where, select: seen(answers) });
  }

  /** The rooms these people have; for a change to one of them, those they have already but for it. */
  roomsOf(
    projectId: string,
    guestIds: readonly string[],
    but?: string,
    tx: Tx = this.prisma,
  ): Promise<RoomRow[]> {
    return tx.roomAllocation.findMany({
      where: {
        projectId,
        ...ON_BOARD,
        ...(but && { id: { not: but } }),
        occupants: { some: { deletedAt: null, guestId: { in: [...guestIds] } } },
      },
      select: seen(null),
    });
  }

  /** Every room on the board as far as counting it, and telling it from another, goes. */
  async places(projectId: string, tx: Tx): Promise<RoomPlace[]> {
    const rows = await tx.roomAllocation.findMany({
      where: { projectId, ...ON_BOARD },
      select: {
        id: true,
        hotelId: true,
        roomCategoryId: true,
        wing: true,
        roomNumber: true,
        checkInDate: true,
        checkOutDate: true,
        isApart: true,
      },
    });
    return rows.map(({ roomCategoryId, roomNumber, checkInDate, checkOutDate, ...row }) => ({
      ...row,
      categoryId: roomCategoryId,
      number: roomNumber,
      dates: { from: checkInDate, to: checkOutDate },
    }));
  }

  async add(
    projectId: string,
    rooms: readonly RoomData[],
    actorId: string,
    tx: Tx,
  ): Promise<string[]> {
    const by = { allocatedBy: actorId, createdBy: actorId };
    const data = rooms.map((room) => ({ id: newId(), projectId, ...room, ...by }));
    await tx.roomAllocation.createMany({ data });
    return data.map(({ id }) => id);
  }

  async update(id: string, room: RoomData, actorId: string, tx: Tx): Promise<void> {
    await tx.roomAllocation.update({ where: { id }, data: { ...room, updatedBy: actorId } });
  }

  async setStatus(
    ids: readonly string[],
    status: RoomAllocationStatus,
    actorId: string,
    tx: Tx,
  ): Promise<void> {
    const where = { id: { in: [...ids] } };
    await tx.roomAllocation.updateMany({ where, data: { status, updatedBy: actorId } });
  }

  /** What the hotel's desk did: where the room then stands, since when, and the number that was given with its key. */
  async atDesk(
    id: string,
    desk: Pick<RoomRow, "status" | "checkedInAt" | "checkedOutAt" | "roomNumber">,
    actorId: string,
    tx: Tx,
  ): Promise<void> {
    await tx.roomAllocation.update({ where: { id }, data: { ...desk, updatedBy: actorId } });
  }

  /**
   * Puts exactly these people in a room, the first of them the one it is booked under. Whoever stays keeps their row,
   * and with it that the team was told that they no longer come.
   */
  async setPeople(
    { projectId, roomId }: { readonly projectId: string; readonly roomId: string },
    guestIds: readonly string[],
    actorId: string,
    tx: Tx,
  ): Promise<void> {
    const here = { roomAllocationId: roomId, projectId };
    const theirs = { ...here, guestId: { in: [...guestIds] } };
    await tx.roomAllocationOccupant.deleteMany({ where: { ...here, NOT: theirs } });
    // Nobody is the first for a moment: a room is booked under one person at most.
    const last = { isPrimaryOccupant: false, updatedBy: actorId };
    await tx.roomAllocationOccupant.updateMany({ where: here, data: last });
    await tx.roomAllocationOccupant.createMany({
      data: guestIds.map((guestId) => ({ id: newId(), ...here, guestId, createdBy: actorId })),
      skipDuplicates: true,
    });
    const [guestId] = guestIds;
    if (guestId) {
      const first = { ...here, guestId };
      await tx.roomAllocationOccupant.updateMany({
        where: first,
        data: { isPrimaryOccupant: true },
      });
    }
    const data = { allocatedBy: actorId, updatedBy: actorId };
    await tx.roomAllocation.update({ where: { id: roomId }, data });
  }

  /** Which of these are on the wedding's guest list, with how old they are. */
  guests(projectId: string, ids: readonly string[], tx: Tx) {
    return tx.guest.findMany({
      where: { projectId, id: { in: [...ids] }, deletedAt: null },
      select: { id: true, firstName: true, lastName: true, ageBand: true },
    });
  }

  /** The nights each of these people sleeps in a room given to them, one row for each room, with when they came to it. */
  nightsOf(projectId: string, guestIds: readonly string[]) {
    return this.prisma.roomAllocationOccupant.findMany({
      where: { projectId, deletedAt: null, guestId: { in: [...guestIds] }, room: ON_BOARD },
      select: {
        guestId: true,
        ...CHANGED,
        room: { select: { checkInDate: true, checkOutDate: true, checkedInAt: true, ...CHANGED } },
      },
    });
  }

  /** Who comes and who goes home on which day, from this one on. The journeys are the travel module's (D-386). */
  async journeysFrom(projectId: string, day: Date): Promise<Journey[]> {
    const rows = await this.prisma.travelSegmentGuest.findMany({
      where: {
        projectId,
        deletedAt: null,
        segment: { deletedAt: null, status: "planned", travelDate: { gte: day } },
      },
      select: { guestId: true, segment: { select: { direction: true, travelDate: true } } },
    });
    return rows.map(({ guestId, segment }) => ({
      guestId,
      direction: segment.direction,
      day: isoDay(segment.travelDate),
    }));
  }

  /** How many rooms each of the team gave out, for whoever looks again at a large change (D-327). */
  async standing(
    projectId: string,
    tx: Tx,
  ): Promise<{ readonly rooms: number; readonly allocatedBy: string | null }[]> {
    const rows = await tx.roomAllocation.groupBy({
      by: ["allocatedBy"],
      where: { projectId, ...ON_BOARD },
      _count: { _all: true },
      orderBy: { allocatedBy: "asc" },
    });
    return rows.map(({ allocatedBy, _count }) => ({ rooms: _count._all, allocatedBy }));
  }
}
