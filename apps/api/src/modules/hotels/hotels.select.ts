import type { Prisma } from "../../generated/prisma/client.js";
import { CLIENT_CATALOGUE_SELECT } from "./hotel-detail-client.select.js";

/*
 * CLIENT-class columns only. The RESTRICTED-NOTES columns (internal_rating, internal_notes) are never
 * selected on this client path and hotel_contacts is never joined (security.md: one response model per
 * audience, built from the principal's classes — not a hide-flag). The destination is embedded so the
 * card and the detail render without an N+1. A staff/Finance hotel view would be a separate select.
 */
export const HOTEL_SELECT = {
  id: true,
  slug: true,
  name: true,
  brand: true,
  starCategory: true,
  address: true,
  descriptionClient: true,
  website: true,
  totalRooms: true,
  streetViewRef: true,
  lastVerifiedAt: true,
  destination: {
    select: { id: true, name: true, slug: true, region: true, state: true, country: true },
  },
} as const;

/*
 * The detail adds the hotel's verified/stale rate cards with ONLY their client-visible items and the
 * backing verification's date (AC-04). The RESTRICTED card fields (source, internal_notes) are never
 * selected; draft and retired cards are excluded, so nothing unpublished reaches a client.
 */
export const DETAIL_HOTEL_SELECT = {
  ...HOTEL_SELECT,
  // The curated hotel-level amenity list (B14). Detail-only — the list/card/compare/saved paths stay lean.
  facilities: true,
  // The CLIENT catalogue fields of D-178 (Slice 12): access, food, the total event space. Never the
  // INTERNAL ones — booking terms, name variants, coordinates (decision 12).
  ...CLIENT_CATALOGUE_SELECT,
  rateCards: {
    where: { deletedAt: null, status: { in: ["verified", "stale"] } },
    orderBy: { name: "asc" },
    select: {
      status: true,
      verification: { select: { verifiedAt: true } },
      items: {
        where: { deletedAt: null, clientVisible: true },
        orderBy: { itemType: "asc" },
        select: { itemType: true, amount: true, amountMax: true, unit: true, inclusionsText: true },
      },
    },
  },
  // Venues and room categories a client weighs on the detail (CP-05). Soft-deleted rows are excluded; every
  // selected column is descriptive (PUBLIC/CLIENT) — a venue/room carries no RESTRICTED field.
  venues: {
    where: { deletedAt: null },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      venueType: true,
      setting: true,
      isIndoor: true,
      areaSqm: true,
      areaSqft: true,
      lengthM: true,
      widthM: true,
      ceilingHeightM: true,
      prefunctionAreaSqm: true,
      prefunctionAreaSqft: true,
      otherLayouts: true,
      capacityNotes: true,
      capacityBanquet: true,
      capacityTheatre: true,
      capacityReception: true,
      facilities: true,
      description: true,
    },
  },
  rooms: {
    where: { deletedAt: null },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      unitType: true,
      viewLabel: true,
      bedConfiguration: true,
      roomCount: true,
      maxOccupancy: true,
      sizeSqm: true,
      sizeSqft: true,
      facilities: true,
      description: true,
    },
  },
} as const satisfies Prisma.HotelSelect;

/*
 * The source rows a card summary needs (B11): the SAME verified/stale, client-visible rate cards the detail
 * uses — so a card's indicative range is the identical client figure, never an internal cost — plus the
 * venues' seating capacities. Nothing else, and nothing RESTRICTED, is selected.
 */
export const SUMMARY_SELECT = {
  id: true,
  rateCards: DETAIL_HOTEL_SELECT.rateCards,
  venues: {
    where: { deletedAt: null },
    select: { capacityBanquet: true, capacityReception: true },
  },
} as const satisfies Prisma.HotelSelect;

export const SAVED_SELECT = {
  id: true,
  note: true,
  createdAt: true,
  hotel: { select: HOTEL_SELECT },
} as const;

export type HotelRow = Prisma.HotelGetPayload<{ select: typeof HOTEL_SELECT }>;
export type HotelDetailRow = Prisma.HotelGetPayload<{ select: typeof DETAIL_HOTEL_SELECT }>;
export type HotelSummaryRow = Prisma.HotelGetPayload<{ select: typeof SUMMARY_SELECT }>;
export type SavedHotelRow = Prisma.SavedHotelGetPayload<{ select: typeof SAVED_SELECT }>;
