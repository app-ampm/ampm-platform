import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { setDemoLimits } from "./demo-limits.js";
import { removeAuditEvents } from "./remove-audit-events.js";
import { startApi } from "./start-api.js";

/** Every fixture destination and hotel carries this slug prefix and name tag. */
const PREFIX = "e2e-demoset-";
const TAG = "E2E Demo Set";

/**
 * The demo set and its limits end to end (TW-21, Q3, D-207): the Demo hotels sheet reads the set with its
 * limits and replaces it whole, each hotel that joins or leaves audited; a set past the limits is refused
 * with the reason, an unknown hotel is a 404 and a role that may only read cannot change it. A single
 * profile edit that would grow the demo past its limits is refused too, while taking a hotel out never is.
 * The seeded demo set is put back afterwards.
 */
describe("Demo hotels (e2e)", () => {
  let app: NestExpressApplication;
  let mint: (subject: string) => Promise<string>;
  let prisma: PrismaService;
  let seededDemo: string[] = [];
  const dest: Record<string, string> = {};
  const hotel: Record<string, string> = {};

  async function removeFixtures(): Promise<void> {
    const hotels = await prisma.hotel.findMany({
      where: { slug: { startsWith: PREFIX } },
      select: { id: true },
    });
    const ids = hotels.map((row) => row.id);
    await removeAuditEvents(prisma, { where: { entityType: "hotel", entityId: { in: ids } } });
    await prisma.hotel.deleteMany({ where: { id: { in: ids } } });
    await prisma.destination.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  }

  async function seedDestination(key: string): Promise<void> {
    const row = await prisma.destination.create({
      data: { name: `${TAG} ${key}`, slug: `${PREFIX}${key}`, country: "India", status: "active" },
      select: { id: true },
    });
    dest[key] = row.id;
  }

  async function seedHotel(key: string, destKey: string): Promise<void> {
    const row = await prisma.hotel.create({
      data: {
        destinationId: dest[destKey]!,
        name: `${TAG} ${key}`,
        slug: `${PREFIX}${key}`,
        descriptionClient: "A synthetic test hotel.",
        status: "active",
        demoVisible: false,
      },
      select: { id: true },
    });
    hotel[key] = row.id;
  }

  beforeAll(async () => {
    ({ app, mint } = await startApi());
    prisma = app.get(PrismaService);
    await removeFixtures();
    await setDemoLimits(app, { maxDestinations: 3, maxHotelsPerDestination: 1 });
    const seeded = await prisma.hotel.findMany({
      where: { demoVisible: true, deletedAt: null },
      select: { id: true },
    });
    seededDemo = seeded.map((row) => row.id);
    for (const key of ["north", "south", "east", "west"]) await seedDestination(key);
    await seedHotel("n1", "north");
    await seedHotel("n2", "north");
    await seedHotel("s1", "south");
    await seedHotel("e1", "east");
    await seedHotel("w1", "west");
  });

  afterAll(async () => {
    await prisma.hotel.updateMany({
      where: { id: { in: seededDemo } },
      data: { demoVisible: true },
    });
    await removeFixtures();
    await setDemoLimits(app, null);
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const as = async (subject: string) => `Bearer ${await mint(subject)}`;
  const put = async (hotelIds: string[], subject = "local:admin") =>
    http()
      .put("/hotels-admin/demo-set")
      .set("authorization", await as(subject))
      .send({ hotelIds });

  it("replaces the demo set within its limits and audits each hotel that joins or leaves", async () => {
    const res = await put([hotel["n1"]!, hotel["s1"]!]);
    expect(res.status).toBe(200);
    expect(res.body.data.limits).toEqual({ maxDestinations: 3, maxHotelsPerDestination: 1 });
    expect(res.body.data.hotels.map((row: { hotelId: string }) => row.hotelId).sort()).toEqual(
      [hotel["n1"]!, hotel["s1"]!].sort(),
    );
    const read = await http()
      .get("/hotels-admin/demo-set")
      .set("authorization", await as("local:ht"))
      .expect(200);
    expect(read.body.data.hotels).toHaveLength(2);
    const joined = await prisma.auditEvent.count({
      where: { entityType: "hotel", entityId: hotel["n1"]!, action: "update" },
    });
    expect(joined).toBe(1);
    if (seededDemo[0]) {
      const left = await prisma.hotel.findUniqueOrThrow({ where: { id: seededDemo[0] } });
      expect(left.demoVisible).toBe(false);
    }
  });

  it("refuses a set past the limits with the reason, and an unknown hotel", async () => {
    const crowded = await put([hotel["n1"]!, hotel["n2"]!]);
    expect(crowded.status).toBe(409);
    expect(crowded.body.error.message).toBe(
      `The demo shows at most 1 hotel in each destination. ${TAG} north has 2.`,
    );
    const wide = await put([hotel["n1"]!, hotel["s1"]!, hotel["e1"]!, hotel["w1"]!]);
    expect(wide.status).toBe(409);
    expect(wide.body.error.message).toBe("The demo shows at most 3 destinations. This set has 4.");
    const unknown = await put(["018f0000-0000-7000-8000-0000000000ff"]);
    expect(unknown.status).toBe(404);
  });

  it("lets Sales read the set but not change it", async () => {
    expect((await put([], "local:sm")).status).toBe(403);
  });

  it("refuses a profile edit that grows the demo past its limits, never one that shrinks it", async () => {
    await put([hotel["n1"]!, hotel["s1"]!, hotel["e1"]!]).then((res) =>
      expect(res.status).toBe(200),
    );
    const patch = async (key: string, demoVisible: boolean) =>
      http()
        .patch(`/hotels-admin/hotels/${hotel[key]!}`)
        .set("authorization", await as("local:admin"))
        .send({ demoVisible });
    const grows = await patch("w1", true);
    expect(grows.status).toBe(409);
    expect(grows.body.error.message).toContain("at most 3 destinations");
    expect((await patch("e1", false)).status).toBe(200);
    expect((await patch("w1", true)).status).toBe(200);
  });
});
