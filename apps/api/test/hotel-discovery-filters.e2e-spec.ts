import type { HotelListQuery } from "@ampm/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { HotelsAdminService } from "../src/modules/hotels/hotels-admin.service.js";
import { HotelsService } from "../src/modules/hotels/hotels.service.js";
import type { Principal } from "../src/policy/principal.types.js";
import { fakeEntitlements, fakePrincipal } from "./discovery-principals.js";
import { startApi } from "./start-api.js";

const TAG = "E2E-Filters";
const PREFIX = "e2e-filters-";
const ACTOR = "00000000-0000-7000-8000-0000000000aa";
const DAY = 86_400_000;

/**
 * CP-04's last filters and CP-03's About (W5 slice 5b, D-226): an indoor or outdoor venue on the same
 * venue as the capacity, the client's own shortlist only, the three orders (pages included), a search
 * sorted another way, the destination's About in reach only, and an empty reach that a search no longer
 * opens. Scoped to one synthetic destination.
 */
describe("Hotel discovery filters and the destination About (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let hotels: HotelsService;
  let destinationId: string;
  let client: Principal;
  const id: Record<string, string> = {};

  async function removeFixtures(): Promise<void> {
    const rows = await prisma.hotel.findMany({ where: { slug: { startsWith: PREFIX } } });
    const ids = rows.map((hotel) => hotel.id);
    const users = await prisma.user.findMany({ where: { email: { startsWith: PREFIX } } });
    const accounts = await prisma.clientAccount.findMany({ where: { name: { startsWith: TAG } } });
    const accountIds = accounts.map((account) => account.id);
    await prisma.savedHotel.deleteMany({ where: { accountId: { in: accountIds } } });
    await prisma.accountContact.deleteMany({ where: { accountId: { in: accountIds } } });
    await prisma.clientAccount.deleteMany({ where: { id: { in: accountIds } } });
    await prisma.user.deleteMany({ where: { id: { in: users.map((user) => user.id) } } });
    await prisma.hotelVenue.deleteMany({ where: { hotelId: { in: ids } } });
    await prisma.hotel.deleteMany({ where: { id: { in: ids } } });
    await prisma.destination.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  }

  async function seed(name: string, verifiedDaysAgo: number | null, venues: [boolean, number][]) {
    const hotel = await prisma.hotel.create({
      data: {
        destinationId,
        name: `${TAG} ${name}`,
        slug: `${PREFIX}${name.toLowerCase().replaceAll(" ", "-")}`,
        status: "active",
        lastVerifiedAt:
          verifiedDaysAgo === null ? null : new Date(Date.now() - verifiedDaysAgo * DAY),
      },
    });
    for (const [isIndoor, seats] of venues) {
      await prisma.hotelVenue.create({
        data: {
          hotelId: hotel.id,
          name: `${name} ${isIndoor ? "Hall" : "Lawn"}`,
          venueType: isIndoor ? "ballroom" : "lawn",
          isIndoor,
          capacityBanquet: seats,
          createdBy: ACTOR,
        },
      });
    }
    id[name] = hotel.id;
  }

  async function provisionClient(): Promise<Principal> {
    const account = await prisma.clientAccount.create({
      data: { name: `${TAG} Mehra`, status: "active" },
    });
    const user = await prisma.user.create({
      data: { userType: "client", name: `${TAG} Mehra`, email: `${PREFIX}mehra@example.com` },
    });
    await prisma.accountContact.create({
      data: { accountId: account.id, name: `${TAG} Mehra`, relation: "primary", userId: user.id },
    });
    await prisma.savedHotel.create({
      data: { accountId: account.id, hotelId: id["Amber Court"]!, savedByUserId: user.id },
    });
    return fakePrincipal("client", fakeEntitlements("all_hotels", false), user.id);
  }

  async function list(query: Partial<HotelListQuery>, who: Principal = client) {
    const page = await hotels.list(who, { destinationId, limit: 20, ...query });
    return { ids: page.items.map((hotel) => hotel.id), nextCursor: page.nextCursor };
  }

  beforeAll(async () => {
    ({ app } = await startApi());
    prisma = app.get(PrismaService);
    hotels = app.get(HotelsService);
    await removeFixtures();
    const destination = await prisma.destination.create({
      data: {
        name: `${TAG} Lakes`,
        slug: `${PREFIX}lakes`,
        country: "India",
        status: "active",
        description: "Palaces on the water.",
        bestSeason: "October to March, cool and dry.",
        gettingThere: "Fly to Udaipur; the lakes are 30 minutes by road.",
      },
    });
    destinationId = destination.id;
    // A ballroom for 600 and a small lawn; a lawn for 600; a never-verified hall for 300.
    await seed("Amber Court", 2, [
      [true, 600],
      [false, 80],
    ]);
    await seed("Banyan Lawns", 10, [[false, 600]]);
    await seed("Cedar House", null, [[true, 300]]);
    client = await provisionClient();
  });

  afterAll(async () => {
    await removeFixtures();
    await app.close();
  });

  it("keeps an indoor or outdoor venue, on the same venue as the capacity", async () => {
    const outdoor = await list({ venueSetting: "outdoor" });
    expect(outdoor.ids).toEqual([id["Amber Court"], id["Banyan Lawns"]]);
    expect((await list({ venueSetting: "indoor" })).ids).toEqual([
      id["Amber Court"],
      id["Cedar House"],
    ]);
    // Amber Court seats 600 indoors but its lawn takes 80: not a 500-seat outdoor venue.
    expect((await list({ venueSetting: "outdoor", minGuestCapacity: 500 })).ids).toEqual([
      id["Banyan Lawns"],
    ]);
  });

  it("keeps the client's own shortlist only, and nothing for a principal with none", async () => {
    expect((await list({ savedOnly: true })).ids).toEqual([id["Amber Court"]]);
    const stranger = fakePrincipal("client", fakeEntitlements("all_hotels", false));
    expect((await list({ savedOnly: true }, stranger)).ids).toEqual([]);
  });

  it("orders by name or the most recently verified, never-verified last, across pages", async () => {
    expect((await list({ sort: "recently_verified" })).ids).toEqual([
      id["Amber Court"],
      id["Banyan Lawns"],
      id["Cedar House"],
    ]);
    await prisma.hotel.update({
      where: { id: id["Banyan Lawns"] },
      data: { lastVerifiedAt: new Date() },
    });
    const seen: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await list({ sort: "recently_verified", limit: 1, cursor });
      seen.push(...page.ids);
      cursor = page.nextCursor ?? undefined;
    } while (cursor);
    expect(seen).toEqual([id["Banyan Lawns"], id["Amber Court"], id["Cedar House"]]);
  });

  it("sorts a search's matches by name when asked", async () => {
    const byName = await list({ q: "lawn", sort: "name" });
    expect(byName.ids).toEqual([id["Amber Court"], id["Banyan Lawns"]]);
  });

  it("gives the destination's About with its hotels in reach, and 404 out of reach", async () => {
    const about = await hotels.destination(client, destinationId);
    expect(about).toMatchObject({
      bestSeason: "October to March, cool and dry.",
      gettingThere: "Fly to Udaipur; the lakes are 30 minutes by road.",
      hotelCount: 3,
    });
    const demo = fakePrincipal("demo", fakeEntitlements("demo_hotels", true));
    await expect(hotels.destination(demo, destinationId)).rejects.toMatchObject({
      code: "not_found",
    });
  });

  it("opens nothing to an empty reach, a search included", async () => {
    const nowhere = fakePrincipal("client", {
      ...fakeEntitlements("all_hotels", false),
      hotelReach: [],
    });
    expect((await list({ q: "lawn" }, nowhere)).ids).toEqual([]);
    expect((await list({}, nowhere)).ids).toEqual([]);
  });

  it("lets Hotel staff write when to go and how to get there", async () => {
    const admin = app.get(HotelsAdminService);
    const updated = await admin.updateDestination(
      destinationId,
      { bestSeason: "November to February.", gettingThere: null },
      ACTOR,
    );
    expect(updated).toMatchObject({ bestSeason: "November to February.", gettingThere: null });
  });
});
