import { Injectable } from "@nestjs/common";
import type { RoomKind, WeddingAccountSetup, WeddingHotelContact } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { WeddingLink } from "../../db/wedding-link.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { CONTACT_SELECT } from "./hotel-subresources.repository.js";
import { toHotelContactView } from "./hotels-admin.view.js";
import { mostGuests } from "./hotels.view.js";

/** A venue of a hotel, as a function is put in it: CLIENT fields only. */
export interface HotelVenueChoice {
  readonly id: string;
  readonly hotelId: string;
  readonly name: string;
  /** The most people it holds, seated or standing. */
  readonly capacity: number | null;
}

/**
 * What a wedding needs of the hotels module (GP-27, D-304, D-311): the account's saved hotels that belong to
 * no wedding yet, linking them to a new one, whether the hotel and destination it names exist, its hotels'
 * contacts, the venues its functions are held in, and the kinds of room its guests sleep in. Reads and one write on this module's own tables, so the projects module never touches
 * them.
 */
@Injectable()
export class SavedHotelLinks {
  constructor(private readonly prisma: PrismaService) {}

  /** The account's live saved hotels that belong to no wedding, newest first. */
  async unlinked(accountId: string): Promise<WeddingAccountSetup["savedHotels"]> {
    const rows = await this.prisma.savedHotel.findMany({
      where: { accountId, projectId: null, deletedAt: null, hotel: { deletedAt: null } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: {
        id: true,
        hotel: { select: { id: true, name: true, destination: { select: { name: true } } } },
      },
    });
    return rows.map(({ id, hotel }) => ({
      id,
      hotel: { id: hotel.id, name: hotel.name },
      destinationName: hotel.destination.name,
    }));
  }

  /**
   * Links the account's unlinked saved hotels to a wedding, only those in `ids` when given, and answers
   * the ids it linked: one missing from the answer was another account's, or already on a wedding.
   */
  async link(
    { accountId, projectId, ids, actorId }: WeddingLink,
    tx: Prisma.TransactionClient,
  ): Promise<string[]> {
    const rows = await tx.savedHotel.updateManyAndReturn({
      where: {
        accountId,
        projectId: null,
        deletedAt: null,
        ...(ids ? { id: { in: [...ids] } } : {}),
      },
      data: { projectId, updatedBy: actorId },
      select: { id: true },
    });
    return rows.map((row) => row.id);
  }

  /** A live hotel and where it is, or null when there is no such hotel. */
  findHotel(id: string): Promise<{ id: string; name: string; destinationId: string } | null> {
    return this.prisma.hotel.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, name: true, destinationId: true },
    });
  }

  /**
   * These hotels' contacts, each hotel's main one first. RESTRICTED-CONTACT: the caller has decided that
   * the reader may see them (`hotels.hotel_contacts.read`).
   */
  async contactsOf(
    hotelIds: readonly string[],
  ): Promise<ReadonlyMap<string, WeddingHotelContact[]>> {
    const rows = await this.prisma.hotelContact.findMany({
      where: { hotelId: { in: [...hotelIds] }, deletedAt: null },
      orderBy: [{ isPrimary: "desc" }, { name: "asc" }, { id: "asc" }],
      select: CONTACT_SELECT,
    });
    const byHotel = new Map<string, WeddingHotelContact[]>();
    for (const row of rows) {
      const { hotelId, ...contact } = toHotelContactView(row);
      byHotel.set(hotelId, [...(byHotel.get(hotelId) ?? []), contact]);
    }
    return byHotel;
  }

  /** The live venues of these hotels, by name. */
  async venuesOf(hotelIds: readonly string[]): Promise<HotelVenueChoice[]> {
    const rows = await this.prisma.hotelVenue.findMany({
      where: { hotelId: { in: [...hotelIds] }, deletedAt: null },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      select: {
        id: true,
        hotelId: true,
        name: true,
        capacityBanquet: true,
        capacityReception: true,
      },
    });
    return rows.map((row) => ({
      id: row.id,
      hotelId: row.hotelId,
      name: row.name,
      capacity: mostGuests(row),
    }));
  }

  /** The hotel a live venue is in, or null when there is no such venue. */
  async hotelOfVenue(id: string): Promise<string | null> {
    const where = { id, deletedAt: null };
    const row = await this.prisma.hotelVenue.findFirst({ where, select: { hotelId: true } });
    return row?.hotelId ?? null;
  }

  /** The live kinds of room of these hotels, by hotel and then by name. */
  async roomKindsOf(hotelIds: readonly string[]): Promise<ReadonlyMap<string, RoomKind[]>> {
    const rows = await this.prisma.hotelRoomCategory.findMany({
      where: { hotelId: { in: [...hotelIds] }, deletedAt: null },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      select: { id: true, hotelId: true, name: true, maxOccupancy: true, roomCount: true },
    });
    const byHotel = new Map<string, RoomKind[]>();
    for (const { id, hotelId, name, maxOccupancy: sleeps, roomCount: rooms } of rows) {
      byHotel.set(hotelId, [...(byHotel.get(hotelId) ?? []), { id, name, sleeps, rooms }]);
    }
    return byHotel;
  }

  /** The hotel a live kind of room is at, or null when there is no such kind. */
  async hotelOfRoomKind(id: string): Promise<string | null> {
    const where = { id, deletedAt: null };
    const row = await this.prisma.hotelRoomCategory.findFirst({ where, select: { hotelId: true } });
    return row?.hotelId ?? null;
  }

  async destinationExists(id: string): Promise<boolean> {
    return (await this.prisma.destination.count({ where: { id, deletedAt: null } })) > 0;
  }
}
