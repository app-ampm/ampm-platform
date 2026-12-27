import { randomUUID } from "node:crypto";

import { RequestMethod } from "@nestjs/common";
import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { PERMISSION, type PermissionRequirement } from "../src/policy/decorators.js";
import { controllerRoutes, handlerOf } from "../src/policy/testing/controller-routes.js";
import { startApi } from "./start-api.js";

const DEMO = "local:demo";
const SA = "local:admin";
const PREFIX = "e2e-demo-reach-";
// The metadata key Nest stores a route's path under (@Controller, @Get); a stable framework constant.
const PATH_METADATA = "path";

/** Every route that lets records leave AMPM as a file: those whose permission is an `export`. */
const exportRoutes = controllerRoutes().flatMap((route) => {
  const handler = handlerOf(route);
  const needs = Reflect.getMetadata(PERMISSION, handler) as PermissionRequirement | undefined;
  if (!needs?.key.endsWith(".export")) return [];
  const parts: string[] = [
    Reflect.getMetadata(PATH_METADATA, route.cls),
    Reflect.getMetadata(PATH_METADATA, handler),
  ];
  return [{ path: `/${parts.join("/")}`, method: route.method }];
});

/**
 * What the shared demo login can't reach by asking for it outright (architecture §6, denial equals absence): a hotel
 * that is not in the demo, its photos and a place on the shortlist; and every way a record leaves AMPM as a file. The
 * exports are found from the routes themselves, so a new one is asked about here without a change.
 */
describe("What a demo is refused (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let mint: (subject: string) => Promise<string>;
  let hidden: { id: string };

  async function removeFixtures(): Promise<void> {
    const ours = { slug: { startsWith: PREFIX } };
    const hotels = await prisma.hotel.findMany({ where: ours, select: { id: true } });
    const ids = hotels.map((hotel) => hotel.id);
    await prisma.mediaAsset.deleteMany({ where: { ownerType: "hotel", ownerId: { in: ids } } });
    await prisma.savedHotel.deleteMany({ where: { hotelId: { in: ids } } });
    await prisma.hotel.deleteMany({ where: ours });
    await prisma.destination.deleteMany({ where: ours });
  }

  /** Weddings and guests on, or as the seed has them: switched off, an export answers 404 to everybody. */
  async function switchWeddings(value: object): Promise<void> {
    await request(app.getHttpServer())
      .put("/admin/configurations/feature.flags")
      .set("authorization", `Bearer ${await mint(SA)}`)
      .send({ value })
      .expect(200);
  }

  beforeAll(async () => {
    ({ app, mint } = await startApi());
    prisma = app.get(PrismaService);
    await removeFixtures();
    await switchWeddings({ weddings: true, guests: true, wedding_day: true });
    const destination = await prisma.destination.create({
      data: { name: "E2E Demo Reach", slug: `${PREFIX}place`, country: "India", status: "active" },
    });
    hidden = await prisma.hotel.create({
      data: {
        destinationId: destination.id,
        name: "E2E Demo Reach Hotel",
        slug: `${PREFIX}hotel`,
        status: "active",
        demoVisible: false,
      },
    });
  });

  afterAll(async () => {
    await switchWeddings({});
    await removeFixtures();
    await app.close();
  });

  const as = async (subject: string, method: "get" | "post", path: string, body?: object) => {
    const token = await mint(subject);
    const asked = request(app.getHttpServer())
      [method](path)
      .set("authorization", `Bearer ${token}`);
    return body ? asked.send(body) : asked;
  };

  it("AC-03.3: finds no hotel outside the demo, by its number, on the shortlist or in a comparison", async () => {
    // It is there: whoever keeps the catalogue opens it.
    expect((await as(SA, "get", `/hotels-admin/hotels/${hidden.id}`)).status).toBe(200);
    for (const path of [`/hotels/${hidden.id}`, `/hotels/compare?ids=${hidden.id}`]) {
      const res = await as(DEMO, "get", path);
      expect(JSON.stringify(res.body), path).not.toContain("E2E Demo Reach");
    }
    expect((await as(DEMO, "get", `/hotels/${hidden.id}`)).status).toBe(404);
    expect((await as(DEMO, "post", `/hotels/${hidden.id}/save`)).status).toBe(404);
    expect(await prisma.savedHotel.count({ where: { hotelId: hidden.id } })).toBe(0);
  });

  it("AC-03.3: opens no photo of a hotel outside the demo", async () => {
    const photo = await prisma.mediaAsset.create({
      data: {
        ownerType: "hotel",
        ownerId: hidden.id,
        kind: "image",
        storageKey: `hotel/${hidden.id}/${randomUUID()}`,
        mimeType: "image/jpeg",
        sizeBytes: 4,
        visibility: "client",
        scanStatus: "clean",
        uploadedBy: randomUUID(),
      },
    });
    for (const path of [`/media/${photo.id}`, `/media/${photo.id}/download-url`]) {
      expect((await as(DEMO, "get", path)).status, path).toBe(404);
    }
  });

  it("AC-37.4: has no chat of its own and finds nobody else's", async () => {
    const conversations = "/chat/conversations";
    const question = { subject: "E2E Demo Reach", body: "How many hotels are there?" };
    expect((await as(DEMO, "get", conversations)).status).toBe(404);
    expect((await as(DEMO, "post", conversations, question)).status).toBe(404);
    expect(await prisma.conversation.count({ where: { subject: question.subject } })).toBe(0);
  });

  it("AC-03.8: takes nothing out of AMPM as a file, whichever way there is", async () => {
    expect(exportRoutes.length).toBeGreaterThanOrEqual(8);
    const events = () => prisma.auditEvent.count({ where: { action: "export" } });
    const before = await events();
    for (const { path, method } of exportRoutes) {
      const asked = path.replace(/:\w+/g, () => randomUUID());
      const verb = method === RequestMethod.POST ? "post" : "get";
      expect((await as(DEMO, verb, asked)).status, path).toBe(404);
    }
    expect(await events()).toBe(before);
    // Not because the pages are off: the Super Admin takes one with the same request.
    const taken = await as(SA, "get", "/projects-admin/reports/weddings/export");
    expect(taken.status).toBe(200);
  });
});
