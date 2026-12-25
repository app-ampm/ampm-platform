import { CONFIG_REGISTRY, isIndoorSetting } from "@ampm/core";

import type { PrismaClient } from "../src/generated/prisma/client.js";
import { verificationNextDueAt } from "../src/modules/hotels/rate-card-verification.js";
import {
  RATES_VERIFIED_AT,
  SUBRESOURCES,
  type HotelSubresources,
} from "./seed-hotel-subresources.data.js";

/*
 * Module C demo depth (data.md: synthetic only). Builds venues, room categories and one verified, client-
 * visible rate card for each of the four seeded hotels, so the shipped discovery slices render real figures
 * on a demo box: B11 card price/capacity, B3 venues, B5 rooms and B7's capacity / verified-rates filters.
 * A verified card needs a verification (AC-04.4), so each hotel also gets a rates HotelVerification its card
 * cites, due again after the configured freshness window, and the hotel's last_verified_at is set from its
 * newest verification, as recording one through the API does. Runs after seedHotels (needs their ids) and
 * before the consultancy demo. Data lives in the sibling file; this is the (re-run safe) upsert logic: each
 * hotel's rates are cleared and rebuilt every run, and its venues and kinds of room are kept, as a wedding's
 * functions are held in the first and its guests sleep in the second.
 */

/** Clears a hotel's seeded children in FK order (items → cards → verifications) so the seed re-runs clean. */
async function clearChildren(prisma: PrismaClient, hotelId: string): Promise<void> {
  await prisma.hotelRateItem.deleteMany({ where: { rateCard: { hotelId } } });
  await prisma.hotelRateCard.deleteMany({ where: { hotelId } });
  await prisma.hotelVerification.deleteMany({ where: { hotelId } });
}

/**
 * Brings one hotel's venues (CP-05 profile data) back to the seeded ones, each kept by its name; any other
 * goes, unless a function is held in it. A venue's `is_indoor` comes from its setting, as the service writes
 * it (D-178): true only for indoor.
 */
async function restoreVenues(
  prisma: PrismaClient,
  hotelId: string,
  { venues }: HotelSubresources,
): Promise<void> {
  const names = venues.map(({ name }) => name);
  await prisma.hotelVenue.deleteMany({
    where: { hotelId, name: { notIn: names }, functions: { none: {} } },
  });
  for (const venue of venues) {
    const data = { ...venue, isIndoor: isIndoorSetting(venue.setting), hotelId, deletedAt: null };
    const kept = await prisma.hotelVenue.updateMany({ where: { hotelId, name: venue.name }, data });
    if (kept.count === 0) await prisma.hotelVenue.create({ data });
  }
}

/** Brings its kinds of room back likewise; one that holds rooms for a wedding stays. */
async function restoreRooms(
  prisma: PrismaClient,
  hotelId: string,
  sub: HotelSubresources,
): Promise<void> {
  const names = sub.rooms.map(({ name }) => name);
  await prisma.hotelRoomCategory.deleteMany({
    where: { hotelId, name: { notIn: names }, roomBlocks: { none: {} } },
  });
  for (const room of sub.rooms) {
    const data = { ...room, hotelId, deletedAt: null };
    const where = { hotelId, name: room.name };
    const kept = await prisma.hotelRoomCategory.updateMany({ where, data });
    if (kept.count === 0) await prisma.hotelRoomCategory.create({ data });
  }
}

/** Creates the rates verification and the verified, client-visible rate card that cites it (AC-04). */
async function createRateCard(
  prisma: PrismaClient,
  hotelId: string,
  sub: HotelSubresources,
): Promise<void> {
  const { maxAgeDays } = CONFIG_REGISTRY["hotel.verification_policy"].default;
  const verification = await prisma.hotelVerification.create({
    data: {
      hotelId,
      fieldGroup: "rates",
      status: "verified",
      source: "contract",
      verifiedAt: RATES_VERIFIED_AT,
      nextDueAt: verificationNextDueAt(RATES_VERIFIED_AT, maxAgeDays),
    },
    select: { id: true },
  });
  await prisma.hotelRateCard.create({
    data: {
      hotelId,
      name: sub.rateCardName,
      currency: "INR",
      status: "verified",
      verificationId: verification.id,
      validFrom: new Date("2026-10-01T00:00:00.000Z"),
      validTo: new Date("2027-09-30T00:00:00.000Z"),
      items: {
        create: sub.rateItems.map((item) => ({
          itemType: item.itemType,
          unit: item.unit,
          amount: item.amount,
          amountMax: item.amountMax,
          isIndicative: true,
          clientVisible: true,
          inclusionsText: item.inclusions,
        })),
      },
    },
  });
}

/** Sets the hotel's last_verified_at to its newest verification (hotels.last_verified_at, AC-04.3). */
async function refreshLastVerifiedAt(prisma: PrismaClient, hotelId: string): Promise<void> {
  const newest = await prisma.hotelVerification.aggregate({
    where: { hotelId, deletedAt: null },
    _max: { verifiedAt: true },
  });
  await prisma.hotel.update({
    where: { id: hotelId },
    data: { lastVerifiedAt: newest._max.verifiedAt ?? null },
  });
}

/**
 * Seeds venues, rooms and one verified client-visible rate card for each synthetic hotel. Idempotent: the
 * venues are kept up to date and the rest is cleared and rebuilt, so the nightly demo restore and a re-run both land the same data.
 */
export async function seedHotelSubresources(prisma: PrismaClient): Promise<void> {
  const slugs = SUBRESOURCES.map((sub) => sub.slug);
  const hotels = await prisma.hotel.findMany({
    where: { slug: { in: slugs } },
    select: { id: true, slug: true },
  });
  const idBySlug = new Map(hotels.map((hotel) => [hotel.slug, hotel.id]));
  for (const sub of SUBRESOURCES) {
    const hotelId = idBySlug.get(sub.slug);
    if (!hotelId) throw new Error(`hotel ${sub.slug} was not seeded`);
    await clearChildren(prisma, hotelId);
    await restoreVenues(prisma, hotelId, sub);
    await restoreRooms(prisma, hotelId, sub);
    await createRateCard(prisma, hotelId, sub);
    await refreshLastVerifiedAt(prisma, hotelId);
  }
}
