import { Injectable } from "@nestjs/common";
import { indiaDay } from "@ampm/core";

import { isoDay } from "../../db/stored-times.js";
import { RoomingRepository } from "../rooms/board/rooming.repository.js";
import { checkingIn, type GuestNights } from "./guest-check-in.js";

/** When the guests whose documents AMPM holds sleep where, by the rooms given to them. */
@Injectable()
export class IdentityCheckIns {
  constructor(private readonly rooms: RoomingRepository) {}

  async nights(projectId: string, guestIds: readonly string[]): Promise<GuestNights[]> {
    if (guestIds.length === 0) return [];
    const rows = await this.rooms.nightsOf(projectId, guestIds);
    return rows.map(({ guestId, room }) => ({
      guestId,
      checkIn: isoDay(room.checkInDate),
      checkOut: isoDay(room.checkOutDate),
      cameOn: room.checkedInAt && indiaDay(room.checkedInAt),
    }));
  }

  /** Who of these is checking in today, by the calendar in India. */
  async today(
    projectId: string,
    rows: readonly { readonly guestId: string }[],
  ): Promise<ReadonlySet<string>> {
    const nights = await this.nights(
      projectId,
      rows.map(({ guestId }) => guestId),
    );
    return checkingIn(nights, indiaDay(new Date()));
  }
}
