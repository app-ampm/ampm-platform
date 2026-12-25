import { Injectable } from "@nestjs/common";
import { errors, firstShortNight, roomsKept, type HeldRooms, type ShortNight } from "@ampm/core";

import { isoDay } from "../../../db/stored-times.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { RoomBlocksRepository } from "../room-blocks.repository.js";
import { RoomingRepository } from "./rooming.repository.js";
import { stayOf } from "./rooming.view.js";

/**
 * That no night has more rooms on the board than the hotel holds (GP-11). Both sides ask it in the transaction that
 * holds the wedding, once they have written: a room that goes on the board, and rooms that go back to the hotel. Only
 * the kinds of room they touched are looked at.
 */
@Injectable()
export class RoomCover {
  constructor(
    private readonly blocks: RoomBlocksRepository,
    private readonly rooms: RoomingRepository,
  ) {}

  /** Refuses (409) in `words` when a night is short of one of these kinds of room. */
  async assert(
    projectId: string,
    categoryIds: readonly string[],
    words: (short: ShortNight) => string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const held = await this.held(projectId, tx);
    const places = await this.rooms.places(projectId, tx);
    const touched = places
      .filter(({ categoryId }) => categoryIds.includes(categoryId))
      .map((place) => ({ ...place, ...stayOf(place) }));
    const short = firstShortNight(held, touched);
    if (short) throw errors.conflict(words(short));
  }

  /** What the hotels hold for a wedding, without what was given back. */
  async held(projectId: string, tx?: Prisma.TransactionClient): Promise<HeldRooms[]> {
    const rows = await this.blocks.list(projectId, tx);
    return rows
      .map((row) => ({
        categoryId: row.category.id,
        checkIn: isoDay(row.dateFrom),
        checkOut: isoDay(row.dateTo),
        rooms: roomsKept({ rooms: row.roomsBlocked, roomsGivenBack: row.roomsReleased }),
      }))
      .filter(({ rooms }) => rooms > 0);
  }
}
