import {
  addDays,
  indiaDay,
  roomsKept,
  type RoomBlock,
  type RoomBlockCreateRequest,
  type RoomRelease,
} from "@ampm/core";

import { moneyToDecimalString, toClientMoney } from "../../common/money.js";
import { isoDay, storedDay } from "../../db/stored-times.js";
import type { RoomBlockData, RoomBlockRow } from "./room-blocks.repository.js";

/** Rooms as a request says them, with those that were given back. */
export type RoomBlockSent = RoomBlockCreateRequest & { readonly roomsGivenBack: number };

/** A row as it was sent, for a change to be laid over it and for the audit log. */
export const asSent = (row: RoomBlockRow): RoomBlockSent => ({
  categoryId: row.category.id,
  checkIn: isoDay(row.dateFrom),
  checkOut: isoDay(row.dateTo),
  rooms: row.roomsBlocked,
  roomsGivenBack: row.roomsReleased,
  status: row.status,
  releaseBy: row.releaseDeadline && isoDay(row.releaseDeadline),
  familyRate: row.clientRateAmount && toClientMoney(row.clientRateAmount),
  notes: row.internalNotes,
});

export const toStored = (sent: RoomBlockSent, hotelId: string): RoomBlockData => ({
  hotelId,
  roomCategoryId: sent.categoryId,
  dateFrom: storedDay(sent.checkIn),
  dateTo: storedDay(sent.checkOut),
  roomsBlocked: sent.rooms,
  roomsReleased: sent.roomsGivenBack,
  releaseDeadline: sent.releaseBy === null ? null : storedDay(sent.releaseBy),
  clientRateAmount: sent.familyRate && moneyToDecimalString(sent.familyRate),
  status: sent.status,
  internalNotes: sent.notes,
});

/** Today in India, and from how many days before the team is to look at rooms that go back. */
export interface ReleaseClock {
  readonly now: Date;
  readonly remindDaysBefore: number;
}

function standingOf(by: string, { now, remindDaysBefore }: ReleaseClock): RoomRelease["standing"] {
  const today = indiaDay(now);
  if (by < today) return "past";
  return by <= addDays(today, remindDaysBefore) ? "soon" : "later";
}

/** Rooms for the team. What AMPM pays for them is not among them: that is read on its own. */
export function toRoomBlock(row: RoomBlockRow, clock: ReleaseClock): RoomBlock {
  const { rooms, roomsGivenBack, releaseBy, ...sent } = asSent(row);
  const isAnyKept = roomsKept({ rooms, roomsGivenBack }) > 0;
  const { id, name, maxOccupancy: sleeps } = row.category;
  return {
    id: row.id,
    hotelId: row.hotelId,
    category: { id, name, sleeps },
    checkIn: sent.checkIn,
    checkOut: sent.checkOut,
    rooms,
    roomsGivenBack,
    status: sent.status,
    release:
      releaseBy !== null && isAnyKept
        ? { by: releaseBy, standing: standingOf(releaseBy, clock) }
        : null,
    familyRate: sent.familyRate,
    notes: sent.notes,
  };
}
