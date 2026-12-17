import type { HotelListQuery } from "@ampm/core";
import type { Entitlements } from "@ampm/policy";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { HotelsService } from "../src/modules/hotels/hotels.service.js";
import type { Principal } from "../src/policy/principal.types.js";
import { startApi } from "./start-api.js";

const TAG = "E2E-Relevance";
const PREFIX = "e2e-relevance-";
const ACTOR = "00000000-0000-7000-8000-0000000000aa";

const entitlements: Entitlements = {
  modules: ["hotel_discovery"],
  readOnlyModules: [],
  hotelReach: ["all_hotels"],
  financeReach: [],
  requestTypes: { wedding: [], account: [] },
  signInRefused: false,
};
const CLIENT: Principal = {
  type: "client",
  userId: "00000000-0000-7000-8000-000000000000",
  name: "T",
  email: null,
  phone: null,
  status: "active",
  lastLoginAt: null,
  memberships: [],
  entitlements,
};

/**
 * Searching the catalogue through the hotel search view (W5 slice 5a, D-224): matches on the name,
 * the venues, the cuisines and the client description, ranked with the name first; a near spelling
 * when nothing matches exactly; never on internal text, a removed venue or a hotel out of reach; an edit
 * found at once; and pages that follow the ranking. Scoped to one synthetic destination.
 */
describe("Hotel search by relevance (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let hotels: HotelsService;
  let destinationId: string;
  const id: Record<string, string> = {};

  async function removeFixtures(): Promise<void> {
    const rows = await prisma.hotel.findMany({ where: { slug: { startsWith: PREFIX } } });
    const ids = rows.map((hotel) => hotel.id);
    await prisma.hotelVenue.deleteMany({ where: { hotelId: { in: ids } } });
    await prisma.hotel.deleteMany({ where: { id: { in: ids } } });
    await prisma.destination.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  }

  async function seed(slug: string, data: Record<string, unknown>, venue?: string, gone = false) {
    const hotel = await prisma.hotel.create({
      data: {
        destinationId,
        name: `${TAG} ${slug}`,
        slug: `${PREFIX}${slug}`,
        status: "active",
        ...data,
      },
    });
    if (venue) {
      await prisma.hotelVenue.create({
        data: {
          hotelId: hotel.id,
          name: venue,
          venueType: "lawn",
          isIndoor: false,
          deletedAt: gone ? new Date() : null,
          createdBy: ACTOR,
        },
      });
    }
    id[slug] = hotel.id;
  }

  async function search(q: string, extra: Partial<HotelListQuery> = {}) {
    const page = await hotels.list(CLIENT, { q, destinationId, limit: 20, ...extra });
    return { ids: page.items.map((hotel) => hotel.id), nextCursor: page.nextCursor };
  }

  beforeAll(async () => {
    ({ app } = await startApi());
    prisma = app.get(PrismaService);
    hotels = app.get(HotelsService);
    await removeFixtures();
    const destination = await prisma.destination.create({
      data: { name: `${TAG} Vale`, slug: `${PREFIX}vale`, country: "India", status: "active" },
    });
    destinationId = destination.id;
    await seed("Moonlit Haveli", { cuisines: ["Rajasthani"] }, "Sheesh Mahal Lawn");
    await seed("Sunrise Court", { descriptionClient: "Rooms open onto an old haveli courtyard." });
    await seed(
      "Quiet Grove",
      { nameAliases: ["Glasshouse Retreat"], internalNotes: "Ask for the tamarind discount." },
      "Banyan Terrace",
      true,
    );
    await seed("Draft Haveli", { status: "draft" });
  });

  afterAll(async () => {
    await removeFixtures();
    await app.close();
  });

  it("ranks a match on the name above one in the description, and finds venues and cuisines", async () => {
    expect((await search("haveli")).ids).toEqual([id["Moonlit Haveli"], id["Sunrise Court"]]);
    expect((await search("sheesh mahal")).ids).toEqual([id["Moonlit Haveli"]]);
    expect((await search("rajasthani")).ids).toEqual([id["Moonlit Haveli"]]);
  });

  it("finds a near spelling only when nothing matches exactly", async () => {
    expect((await search("moonlt")).ids).toEqual([id["Moonlit Haveli"]]);
  });

  it("never matches internal text, a removed venue or a hotel out of reach", async () => {
    expect((await search("glasshouse")).ids).toEqual([]);
    expect((await search("tamarind")).ids).toEqual([]);
    expect((await search("banyan terrace")).ids).toEqual([]);
    expect((await search("draft")).ids).toEqual([]);
  });

  it("finds an edit at once, and pages in the ranked order", async () => {
    await prisma.hotel.update({
      where: { id: id["Quiet Grove"] },
      data: { descriptionClient: "A rooftop observatory for the sangeet." },
    });
    expect((await search("observatory")).ids).toEqual([id["Quiet Grove"]]);

    const first = await search("haveli", { limit: 1 });
    expect(first).toEqual({ ids: [id["Moonlit Haveli"]], nextCursor: id["Moonlit Haveli"] });
    const second = await search("haveli", { limit: 1, cursor: first.nextCursor ?? undefined });
    expect(second).toEqual({ ids: [id["Sunrise Court"]], nextCursor: null });
  });
});
