import { Injectable } from "@nestjs/common";
import { errors, type WeddingRoomBlocks } from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";
import { SavedHotelLinks } from "../hotels/saved-hotel-links.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";

const NOT_THEIRS = "Choose a kind of room at one of this wedding’s hotels";

/** The wedding's hotels and the kinds of room they have, for what is held at them and who sleeps in them. */
@Injectable()
export class RoomKinds {
  constructor(
    private readonly records: WeddingRecords,
    private readonly hotels: SavedHotelLinks,
  ) {}

  /** The main hotel first, each with its kinds of room by name. */
  async at(projectId: string): Promise<WeddingRoomBlocks["hotels"]> {
    const hotels = await this.records.hotelsOf(projectId);
    const kinds = await this.hotels.roomKindsOf(hotels.map(({ id }) => id));
    return hotels.map(({ id, name }) => ({ id, name, kinds: kinds.get(id) ?? [] }));
  }

  /** The hotel a kind of room is at; refuses (400) one that is not at a hotel of the wedding's. */
  async hotelOf(projectId: string, id: string, tx: Prisma.TransactionClient): Promise<string> {
    const hotelId = await this.hotels.hotelOfRoomKind(id);
    if (hotelId === null || !(await this.records.hasHotel(projectId, hotelId, tx))) {
      throw errors.validation([{ path: "categoryId", message: NOT_THEIRS }]);
    }
    return hotelId;
  }
}
