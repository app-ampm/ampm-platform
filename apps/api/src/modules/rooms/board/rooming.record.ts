import { Injectable } from "@nestjs/common";
import { formatDay, indiaClock, indiaDay } from "@ampm/core";

import {
  type GuestErasure,
  GuestRecord,
  type Held,
  type HeldFact,
  type HeldGuest,
} from "../../../common/guest-record.js";
import { PrismaService } from "../../../db/prisma.service.js";
import { isoDay } from "../../../db/stored-times.js";
import { Prisma, type RoomNeed } from "../../../generated/prisma/client.js";

type Tx = Prisma.TransactionClient;

const NEEDS: Readonly<Record<RoomNeed, string>> = {
  unknown: "Not said yet",
  yes: "Yes",
  no: "No, you sleep elsewhere",
};

const ROOM = {
  roomNumber: true,
  checkInDate: true,
  checkOutDate: true,
  checkedInAt: true,
  checkedOutAt: true,
  category: { select: { name: true, hotel: { select: { name: true } } } },
} as const satisfies Prisma.RoomAllocationSelect;

type Room = Prisma.RoomAllocationGetPayload<{ select: typeof ROOM }>;

const on = (moment: Date): string => `${formatDay(indiaDay(moment))}, ${indiaClock(moment)}`;

/** What the hotel's desk wrote down of a room (D-423). */
const deskLine = ({ checkedInAt, checkedOutAt }: Room): string =>
  [
    checkedInAt && `You came to it on ${on(checkedInAt)}`,
    checkedOutAt && `You left it on ${on(checkedOutAt)}`,
  ]
    .filter(Boolean)
    .map((line) => `. ${line}`)
    .join("");

const roomLine = (room: Room): HeldFact => {
  const { roomNumber, checkInDate, checkOutDate, category } = room;
  const nights = `${formatDay(isoDay(checkInDate))} to ${formatDay(isoDay(checkOutDate))}`;
  return {
    label: `${category.name} at ${category.hotel.name}${roomNumber === null ? "" : `, room ${roomNumber}`}`,
    value: `${nights}${deskLine(room)}`,
  };
};

/**
 * Where a guest sleeps (D-394): `room_allocation_occupants` and `household_stays`. Whoever is erased is in no room any
 * more, and the room is booked under the next of those in it. The lists the hotels were given name people by their ids
 * alone, so nobody's name stands in them either.
 */
@Injectable()
export class RoomingRecord extends GuestRecord {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async held({ projectId, guestId, householdId }: HeldGuest): Promise<Held> {
    const [stay, beds] = await Promise.all([
      this.prisma.householdStay.findFirst({
        where: { projectId, familyGroupId: householdId, deletedAt: null },
        select: { needsRoom: true, wishes: true },
      }),
      this.prisma.roomAllocationOccupant.findMany({
        where: { projectId, guestId, deletedAt: null, room: { deletedAt: null } },
        orderBy: { room: { checkInDate: "asc" } },
        select: { room: { select: ROOM } },
      }),
    ]);
    const facts = [
      ...(stay ? [{ label: "Needs a room", value: NEEDS[stay.needsRoom] }] : []),
      ...(stay?.wishes ? [{ label: "What you wished for", value: stay.wishes }] : []),
      ...beds.map(({ room }) => roomLine(room)),
    ];
    return { parts: [{ title: "Where you stay", facts }] };
  }

  async erase({ projectId, people, emptied, by }: GuestErasure, tx: Tx): Promise<void> {
    const guestId = { in: people.map((person) => person.guestId) };
    const left = await tx.roomAllocationOccupant.findMany({
      where: { projectId, guestId, isPrimaryOccupant: true, deletedAt: null },
      select: { roomAllocationId: true },
    });
    await tx.roomAllocationOccupant.deleteMany({ where: { projectId, guestId } });
    await this.passOn(
      left.map(({ roomAllocationId }) => roomAllocationId),
      by,
      tx,
    );
    await tx.householdStay.updateMany({
      where: { projectId, familyGroupId: { in: [...emptied] }, wishes: { not: null } },
      data: { wishes: null, updatedBy: by },
    });
  }

  /** The first of those still in each of these rooms is the one it is booked under now. */
  private async passOn(roomIds: string[], by: string, tx: Tx): Promise<void> {
    if (roomIds.length === 0) return;
    await tx.$executeRaw`
      UPDATE room_allocation_occupants o SET is_primary_occupant = true, updated_by = ${by}::uuid, updated_at = now()
      WHERE o.id IN (
        SELECT DISTINCT ON (room_allocation_id) id FROM room_allocation_occupants
        WHERE room_allocation_id = ANY(${roomIds}::uuid[]) AND deleted_at IS NULL
        ORDER BY room_allocation_id, id)`;
  }
}
