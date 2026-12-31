import {
  catalogueStars,
  type HotelListQuery,
  type HotelListSort,
  type HotelReach,
} from "@ampm/core";

import { BY_NAME, byMoment, thenBy, type Order } from "../../db/list-page.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { familyWeddingsWhere } from "../../policy/wedding-state.js";

/*
 * The client catalogue's WHERE and ORDER (CP-04; feature 9.4, AC-04.6; W5 slice 5b): the reach scope,
 * always, and the optional discovery filters, each narrowing within it. Pure, so the rules read and test
 * apart from Prisma's I/O.
 */

/** Whose hotels are read: what their access opens, and who they are, to know their weddings. */
export interface ClientReach {
  readonly hotelReach: readonly HotelReach[];
  readonly userId: string;
}

/**
 * The hotels a principal's reach opens: active and not deleted; a demo reach only `demo_visible` ones; a
 * wedding's own hotels, in any role, for one with no plan who is on that wedding (permission-matrix §3,
 * AC-06.7, D-311); an empty reach none at all. Compose it with AND, never a spread: its
 * `id: { in: [] }` guard would be overwritten by a sibling `id` (last key wins), reopening the catalogue to
 * an empty reach.
 *
 * @example
 * prisma.hotel.findFirst({ where: { AND: [reachWhere({ hotelReach, userId }), { id: hotelId }] } });
 */
export function reachWhere({ hotelReach, userId }: ClientReach): Prisma.HotelWhereInput {
  const base: Prisma.HotelWhereInput = { status: "active", deletedAt: null };
  if (hotelReach.includes("all_hotels")) return base;
  if (hotelReach.includes("demo_hotels")) return { ...base, demoVisible: true };
  if (hotelReach.includes("project_hotels")) {
    const project = familyWeddingsWhere(userId, new Date());
    return { ...base, weddings: { some: { deletedAt: null, project } } };
  }
  return { ...base, id: { in: [] } };
}

/**
 * The venue a hotel must have, or null when neither venue filter is set: one live venue seating at least
 * `minGuestCapacity` (banquet or reception), of the chosen setting. Both on the SAME venue, so "500 guests,
 * outdoor" means a lawn that seats 500, not a ballroom that does and a small lawn beside it. A venue's
 * `is_indoor` follows its setting (semi-open counts as open air: hotel-child-write.ts).
 */
function venueWhere(query: HotelListQuery): Prisma.HotelVenueWhereInput | null {
  if (!query.minGuestCapacity && !query.venueSetting) return null;
  const venue: Prisma.HotelVenueWhereInput = { deletedAt: null };
  if (query.minGuestCapacity) {
    venue.OR = [
      { capacityBanquet: { gte: query.minGuestCapacity } },
      { capacityReception: { gte: query.minGuestCapacity } },
    ];
  }
  if (query.venueSetting) venue.isIndoor = query.venueSetting === "indoor";
  return venue;
}

/**
 * The star categories a chosen rating keeps, however each is written: "5", "5 star", "5-star", and the
 * same rating with words of its own ("5 star deluxe"). A category that is no rating matches exactly.
 *
 * @example
 * starWhere("Heritage"); // [{ starCategory: "Heritage" }]
 */
function starWhere(star: string): Prisma.HotelWhereInput[] {
  const kept = catalogueStars(star);
  if (!/^\d/.test(kept) || kept.includes(" ")) return [{ starCategory: kept }];
  return [
    { starCategory: kept },
    { starCategory: { startsWith: `${kept} ` } },
    { starCategory: { startsWith: `${kept}-` } },
  ];
}

/**
 * The account whose shortlist `savedOnly` keeps: its live saved hotels. A principal with no account (none
 * to save into) keeps nothing; the filter never widens to every shortlist.
 */
function savedWhere(accountId: string | null): Prisma.HotelWhereInput {
  return accountId
    ? { savedBy: { some: { accountId, deletedAt: null } } }
    : { savedBy: { some: { id: { in: [] } } } };
}

/**
 * The catalogue WHERE: the reach scope plus each discovery filter given. A `gte` on a nullable column
 * excludes unknown values, as a filter should; the numeric filters guard on truthiness, so a 0 or an empty
 * param (`?minRooms=`, which coerces to 0) is a no-op rather than a filter that drops every unknown value.
 * `savedAccountId` is the caller's account, looked up by the service, and read only with `savedOnly`.
 *
 * @example
 * catalogueWhere(reach, { limit: 20, venueSetting: "outdoor" }, null).venues;
 * // { some: { deletedAt: null, isIndoor: false } }
 */
export function catalogueWhere(
  reach: ClientReach,
  query: HotelListQuery,
  savedAccountId: string | null,
): Prisma.HotelWhereInput {
  const where = reachWhere(reach);
  if (query.destinationId) where.destinationId = query.destinationId;
  if (query.q) where.name = { contains: query.q, mode: "insensitive" };
  if (query.star) where.OR = starWhere(query.star);
  if (query.minRooms) where.totalRooms = { gte: query.minRooms };
  const venue = venueWhere(query);
  if (venue) where.venues = { some: venue };
  if (query.verifiedRatesOnly) {
    where.rateCards = {
      some: {
        deletedAt: null,
        status: "verified",
        items: { some: { deletedAt: null, clientVisible: true } },
      },
    };
  }
  return query.savedOnly ? { AND: [where, savedWhere(savedAccountId)] } : where;
}

const LAST_VERIFIED = thenBy(byMoment("lastVerifiedAt", "desc", { nulls: "last" }), BY_NAME);

/** What a hotel of the catalogue is sorted by. */
type CatalogueRow = {
  readonly id: string;
  readonly name: string;
  readonly lastVerifiedAt: Date | null;
};

/**
 * The order of a page that is not ranked by relevance: by name, or the most recently verified first
 * (never-verified hotels last); each ends on the id, so the cursor pages are stable.
 */
export const catalogueOrder = (sort: Exclude<HotelListSort, "relevance">): Order<CatalogueRow> =>
  sort === "recently_verified" ? LAST_VERIFIED : BY_NAME;

/** A destination's About fields (CLIENT), for CP-03. */
export const DESTINATION_ABOUT_SELECT = {
  id: true,
  name: true,
  slug: true,
  region: true,
  state: true,
  country: true,
  description: true,
  bestSeason: true,
  gettingThere: true,
} as const satisfies Prisma.DestinationSelect;
export type DestinationDetailRow = Prisma.DestinationGetPayload<{
  select: typeof DESTINATION_ABOUT_SELECT;
}> & { readonly hotelCount: number };

/** How a non-ranked catalogue page is read: its order, the caller's account for `savedOnly`, a search's matches. */
export interface CatalogueListOptions {
  readonly sort: "name" | "recently_verified";
  readonly savedAccountId: string | null;
  readonly ids?: readonly string[] | undefined;
}
