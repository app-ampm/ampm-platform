import { randomUUID } from "node:crypto";

import type { MediaVisibility } from "@ampm/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { startApi } from "./start-api.js";

const TAG = "E2E-PublicDest";
const PREFIX = "e2e-publicdest-";
const ACTOR = "00000000-0000-7000-8000-0000000000aa"; // a plain Uuid for created_by (no FK)

/**
 * The public website's destinations (PUB-04, W8 slice 8a-1, D-241), with no sign-in: only destinations the
 * team marks public and active are listed or open; at one, only its active hotels marked public showcase
 * show, as a name and a cover photo marked public (a client-only photo is no cover here). Anything not
 * public is the same 404 as a slug that does not exist.
 */
describe("Public destinations (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  const http = () => request(app.getHttpServer());

  async function removeFixtures(): Promise<void> {
    const hotels = await prisma.hotel.findMany({
      where: { slug: { startsWith: PREFIX } },
      select: { id: true },
    });
    const ids = hotels.map((hotel) => hotel.id);
    await prisma.mediaAsset.deleteMany({ where: { ownerType: "hotel", ownerId: { in: ids } } });
    await prisma.hotel.deleteMany({ where: { id: { in: ids } } });
    await prisma.destination.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  }

  async function seedDestination(slug: string, publicVisible: boolean): Promise<string> {
    const row = await prisma.destination.create({
      data: {
        name: `${TAG} ${slug}`,
        slug: `${PREFIX}${slug}`,
        region: "Rajasthan",
        state: "Rajasthan",
        country: "India",
        description: "Lakes and palaces.",
        bestSeason: "October to March.",
        gettingThere: "Fly to Udaipur.",
        status: "active",
        publicVisible,
        createdBy: ACTOR,
      },
      select: { id: true },
    });
    return row.id;
  }

  async function seedHotel(
    destinationId: string,
    slug: string,
    opts: { showcase: boolean; status?: "active" | "draft"; cover?: MediaVisibility },
  ): Promise<void> {
    const hotel = await prisma.hotel.create({
      data: {
        destinationId,
        name: `${TAG} ${slug}`,
        slug: `${PREFIX}${slug}`,
        status: opts.status ?? "active",
        publicShowcase: opts.showcase,
        internalNotes: "Never public.",
      },
      select: { id: true },
    });
    if (!opts.cover) return;
    const storageKey = `hotel/${hotel.id}/${randomUUID()}`;
    await prisma.mediaAsset.create({
      data: {
        ownerType: "hotel",
        ownerId: hotel.id,
        kind: "image",
        storageKey,
        thumbnailKey: `${storageKey}.thumb`,
        webKey: `${storageKey}.web`,
        mimeType: "image/jpeg",
        sizeBytes: 100,
        scanStatus: "clean",
        visibility: opts.cover,
        rightsStatus: "owned",
        sortOrder: 0,
        createdBy: ACTOR,
        uploadedBy: ACTOR,
      },
    });
  }

  beforeAll(async () => {
    ({ app } = await startApi());
    prisma = app.get(PrismaService);
    await removeFixtures();
    const lakes = await seedDestination("lakes", true);
    const hidden = await seedDestination("hidden", false);
    await seedHotel(lakes, "palace", { showcase: true, cover: "public" });
    await seedHotel(lakes, "haveli", { showcase: true, cover: "client" });
    await seedHotel(lakes, "unlisted", { showcase: false, cover: "public" });
    await seedHotel(lakes, "draft", { showcase: true, status: "draft" });
    await seedHotel(hidden, "secret", { showcase: true, cover: "public" });
  });

  afterAll(async () => {
    await removeFixtures();
    await app.close();
  });

  it("lists only the destinations marked public, with no sign-in", async () => {
    const res = await http().get("/hotels/public/destinations").expect(200);
    const ours = res.body.data.items.filter((item: { slug: string }) =>
      item.slug.startsWith(PREFIX),
    );
    expect(ours).toEqual([
      {
        slug: `${PREFIX}lakes`,
        name: `${TAG} lakes`,
        region: "Rajasthan",
        state: "Rajasthan",
        description: "Lakes and palaces.",
      },
    ]);
  });

  it("opens a public destination with its active showcase hotels, each a name and a public cover", async () => {
    const res = await http().get(`/hotels/public/destinations/${PREFIX}lakes`).expect(200);
    const page = res.body.data;
    expect(page).toMatchObject({
      slug: `${PREFIX}lakes`,
      bestSeason: "October to March.",
      gettingThere: "Fly to Udaipur.",
    });
    expect(page.hotels.map((hotel: { name: string }) => hotel.name)).toEqual([
      `${TAG} haveli`,
      `${TAG} palace`,
    ]);
    const [haveli, palace] = page.hotels;
    expect(haveli.coverUrl).toBeNull(); // its only photo is for clients
    expect(palace.coverUrl).toContain("/media/blob?");
    expect(Object.keys(palace).sort()).toEqual(["coverUrl", "name"]);
    expect(JSON.stringify(page)).not.toContain("Never public.");
  });

  it("answers 404 for a destination not marked public, as for one that does not exist", async () => {
    await http().get(`/hotels/public/destinations/${PREFIX}hidden`).expect(404);
    await http().get(`/hotels/public/destinations/${PREFIX}nowhere`).expect(404);
  });

  it("refuses a slug that is not one", async () => {
    await http().get("/hotels/public/destinations/Not%20A%20Slug").expect(400);
  });
});
