import { Injectable } from "@nestjs/common";
import { indiaDay } from "@ampm/core";

import { isoDay } from "../../db/stored-times.js";
import { RoomingRepository } from "../rooms/board/rooming.repository.js";
import { checkingIn, type GuestNights, type RoomChange } from "./guest-check-in.js";

/** The wedding whose guests these are, with its first and last day. */
export interface WeddingOfGuests {
  readonly id: string;
  readonly dateFrom: Date;
  readonly dateTo: Date;
}

/** When the guests whose documents AMPM holds sleep where, by the rooms given to them. */
@Injectable()
export class IdentityCheckIns {
  constructor(private readonly rooms: RoomingRepository) {}

  async nights(projectId: string, guestIds: readonly string[]): Promise<GuestNights[]> {
    if (guestIds.length === 0) return [];
    const rows = await this.rooms.nightsOf(projectId, guestIds);
    return rows.map(({ guestId, room, ...place }) => ({
      guestId,
      checkIn: isoDay(room.checkInDate),
      checkOut: isoDay(room.checkOutDate),
      cameOn: room.checkedInAt && indiaDay(room.checkedInAt),
      changes: [room, place].flatMap(({ createdBy, createdAt, updatedBy, updatedAt }) => [
        { by: createdBy, at: createdAt },
        { by: updatedBy, at: updatedAt },
      ]),
    }));
  }

  /** Who of these is checking in today, by the calendar in India, with what was changed of their rooms. */
  async today(
    { id, dateFrom, dateTo }: WeddingOfGuests,
    rows: readonly { readonly guestId: string }[],
  ): Promise<ReadonlyMap<string, readonly RoomChange[]>> {
    const nights = await this.nights(
      id,
      rows.map(({ guestId }) => guestId),
    );
    return checkingIn(nights, { from: isoDay(dateFrom), to: isoDay(dateTo) }, indiaDay(new Date()));
  }
}
