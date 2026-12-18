import { Injectable } from "@nestjs/common";
import type { HotelStatus } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import { Prisma } from "../../generated/prisma/client.js";
import { HOTEL_CATALOGUE_SELECT } from "./hotel-catalogue.select.js";
import { stringListInput } from "./hotel-string-lists.js";
import { CONTACT_SELECT, ROOM_SELECT, VENUE_SELECT } from "./hotel-subresources.repository.js";

/*
 * The STAFF hotel catalogue repository (HT/SA; feature 9.1). Unlike the client discovery repository,
 * this selects the RESTRICTED-NOTES internal fields (internal_rating/notes) and joins contacts, because
 * the audience is staff with the `hotels.*` keys. No entitlement scope here — authorisation is the
 * controller's `@RequirePermission` plus the soft-delete filter. Writes take an optional transaction so
 * the import can write many rows atomically (its own lookups are in hotel-import.repository.ts). Rooms,
 * venues and contacts are read on the detail.
 */

/** Every staff hotel column: the profile, the D-178 block and the RESTRICTED-NOTES pair. */
export const STAFF_HOTEL_SELECT = {
  id: true,
  destinationId: true,
  name: true,
  slug: true,
  brand: true,
  starCategory: true,
  address: true,
  latitude: true,
  longitude: true,
  descriptionClient: true,
  website: true,
  status: true,
  demoVisible: true,
  publicShowcase: true,
  internalRating: true,
  internalNotes: true,
  totalRooms: true,
  streetViewRef: true,
  facilities: true,
  lastVerifiedAt: true,
  ...HOTEL_CATALOGUE_SELECT,
} as const satisfies Prisma.HotelSelect;

const DESTINATION_SELECT = {
  id: true,
  name: true,
  slug: true,
  region: true,
  state: true,
  country: true,
  description: true,
  bestSeason: true,
  gettingThere: true,
  status: true,
  publicVisible: true,
} as const;

const STAFF_HOTEL_DETAIL_SELECT = {
  ...STAFF_HOTEL_SELECT,
  destination: { select: DESTINATION_SELECT },
  rooms: { where: { deletedAt: null }, orderBy: { name: "asc" }, select: ROOM_SELECT },
  venues: { where: { deletedAt: null }, orderBy: { name: "asc" }, select: VENUE_SELECT },
  contacts: {
    where: { deletedAt: null },
    orderBy: [{ isPrimary: "desc" }, { name: "asc" }],
    select: CONTACT_SELECT,
  },
} as const satisfies Prisma.HotelSelect;

export type StaffHotelRow = Prisma.HotelGetPayload<{ select: typeof STAFF_HOTEL_SELECT }>;
export type StaffHotelDetailRow = Prisma.HotelGetPayload<{
  select: typeof STAFF_HOTEL_DETAIL_SELECT;
}>;
export type DestinationRow = Prisma.DestinationGetPayload<{ select: typeof DESTINATION_SELECT }>;

/** The staff list's destination (TW-20): its columns plus a count of its hotels, deleted ones left out. */
const DESTINATION_LIST_SELECT = {
  ...DESTINATION_SELECT,
  _count: { select: { hotels: { where: { deletedAt: null } } } },
} as const satisfies Prisma.DestinationSelect;

export type DestinationListRow = Prisma.DestinationGetPayload<{
  select: typeof DESTINATION_LIST_SELECT;
}>;

/** A hotel's JSON string-list columns, written as lists (stringListInput turns null into SQL NULL). */
type HotelListColumns = "facilities" | "nameAliases" | "cuisines";

/**
 * The columns a create (staff or import) writes to a hotel; `destinationId`/`slug`/`name` are always set.
 * A column left undefined is not written: Prisma skips it, so it keeps its default.
 */
export type HotelWriteData = Omit<
  Prisma.HotelUncheckedCreateInput,
  "id" | "createdAt" | "updatedAt" | "createdBy" | "updatedBy" | "deletedAt" | HotelListColumns
> & { [K in HotelListColumns]?: readonly string[] | null };
/** A hotel update: a column left undefined keeps its value (Prisma skips it), a null clears it. */
export type HotelUpdatePatch = Partial<Omit<HotelWriteData, "slug">>;
export type DestinationWriteData = Omit<
  Prisma.DestinationUncheckedCreateInput,
  "id" | "createdAt" | "updatedAt" | "createdBy" | "updatedBy" | "deletedAt"
>;
export type DestinationUpdatePatch = Partial<Omit<DestinationWriteData, "slug">>;

/** The staff hotel list's filters (hotelStaffListQuery without its paging). */
export interface StaffHotelFilters {
  readonly destinationId?: string | undefined;
  readonly status?: HotelStatus | undefined;
  readonly q?: string | undefined;
  readonly freshness?: "stale" | undefined;
}

/**
 * A hotel whose rates are stale: one of its live rate cards was marked stale by the nightly freshness
 * sweep (older than `hotel.verification_policy.maxAgeDays`) and has not been retired since.
 */
const STALE_RATES = {
  rateCards: { some: { status: "stale", deletedAt: null } },
} satisfies Prisma.HotelWhereInput;

@Injectable()
export class HotelsAdminRepository {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    filters: StaffHotelFilters,
    limit: number,
    cursor?: string,
  ): Promise<{ rows: StaffHotelRow[]; nextCursor: string | null }> {
    const where: Prisma.HotelWhereInput = { deletedAt: null };
    if (filters.destinationId) where.destinationId = filters.destinationId;
    if (filters.status) where.status = filters.status;
    if (filters.q) where.name = { contains: filters.q, mode: "insensitive" };
    if (filters.freshness === "stale") Object.assign(where, STALE_RATES);
    const hotels = await this.prisma.hotel.findMany({
      where,
      orderBy: [{ name: "asc" }, { id: "asc" }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: STAFF_HOTEL_SELECT,
    });
    const hasMore = hotels.length > limit;
    const rows = hasMore ? hotels.slice(0, limit) : hotels;
    return { rows, nextCursor: hasMore ? rows[rows.length - 1]!.id : null };
  }

  /** Active hotels with a stale rate card: the dashboard's card, the list's `freshness=stale` (D-233). */
  countStaleRates(): Promise<number> {
    return this.prisma.hotel.count({
      where: { deletedAt: null, status: "active", ...STALE_RATES },
    });
  }

  findDetail(hotelId: string): Promise<StaffHotelDetailRow | null> {
    return this.prisma.hotel.findFirst({
      where: { id: hotelId, deletedAt: null },
      select: STAFF_HOTEL_DETAIL_SELECT,
    });
  }

  findById(hotelId: string): Promise<StaffHotelRow | null> {
    return this.prisma.hotel.findFirst({
      where: { id: hotelId, deletedAt: null },
      select: STAFF_HOTEL_SELECT,
    });
  }

  async slugExists(slug: string, exceptId?: string): Promise<boolean> {
    const row = await this.prisma.hotel.findFirst({
      where: { slug, ...(exceptId ? { id: { not: exceptId } } : {}) },
      select: { id: true },
    });
    return row !== null;
  }

  async createHotel(
    data: HotelWriteData,
    actorId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<string> {
    const row = await (tx ?? this.prisma).hotel.create({
      data: { ...data, ...listColumns(data), createdBy: actorId, updatedBy: actorId },
      select: { id: true },
    });
    return row.id;
  }

  async updateHotel(
    hotelId: string,
    patch: HotelUpdatePatch,
    actorId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<void> {
    await (tx ?? this.prisma).hotel.update({
      where: { id: hotelId },
      data: { ...patch, ...listColumns(patch), updatedBy: actorId },
    });
  }

  async softDeleteHotel(
    hotelId: string,
    actorId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<void> {
    await (tx ?? this.prisma).hotel.update({
      where: { id: hotelId },
      data: { deletedAt: new Date(), updatedBy: actorId },
    });
  }

  // --- Destinations ---

  listDestinations(): Promise<DestinationListRow[]> {
    return this.prisma.destination.findMany({
      where: { deletedAt: null },
      orderBy: { name: "asc" },
      select: DESTINATION_LIST_SELECT,
    });
  }

  findDestinationBySlug(
    slug: string,
    tx?: Prisma.TransactionClient,
  ): Promise<{ id: string } | null> {
    return (tx ?? this.prisma).destination.findFirst({
      where: { slug, deletedAt: null },
      select: { id: true },
    });
  }

  findDestinationById(id: string): Promise<DestinationRow | null> {
    return this.prisma.destination.findFirst({
      where: { id, deletedAt: null },
      select: DESTINATION_SELECT,
    });
  }

  async createDestination(
    data: DestinationWriteData,
    actorId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<string> {
    const row = await (tx ?? this.prisma).destination.create({
      data: { ...data, createdBy: actorId, updatedBy: actorId },
      select: { id: true },
    });
    return row.id;
  }

  async updateDestination(
    id: string,
    patch: DestinationUpdatePatch,
    actorId: string,
  ): Promise<void> {
    await this.prisma.destination.update({ where: { id }, data: { ...patch, updatedBy: actorId } });
  }

  /**
   * Runs `work` inside one transaction, so a write and its audit, or the valid rows of an import, land
   * all-or-nothing. Prisma's default timeout is 5 s; the import passes a longer one for a large file.
   */
  transaction<T>(
    work: (tx: Prisma.TransactionClient) => Promise<T>,
    options?: { readonly timeout?: number; readonly maxWait?: number },
  ): Promise<T> {
    return this.prisma.$transaction(work, options);
  }
}

/** The JSON list columns of a write, as Prisma takes them (undefined keeps a column, null clears it). */
function listColumns(data: { [K in HotelListColumns]?: readonly string[] | null }): {
  [K in HotelListColumns]: ReturnType<typeof stringListInput>;
} {
  return {
    facilities: stringListInput(data.facilities),
    nameAliases: stringListInput(data.nameAliases),
    cuisines: stringListInput(data.cuisines),
  };
}
