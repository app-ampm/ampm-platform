import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { importCalls } from "./hotel-import-calls.js";
import { ROOMY_DEMO, setDemoLimits } from "./demo-limits.js";
import { removeAuditEvents } from "./remove-audit-events.js";
import { startApi } from "./start-api.js";

/** Imported fixtures all carry this slug prefix so the suite cleans up after itself. */
const PREFIX = "e2e-import-";

const IMG_A = "https://img.example/hotel-a.jpg";
const IMG_B = "b-hero.png";
const HEADER = "destinationSlug,name,slug,starCategory,totalRooms,demoVisible,imageRef";
const CSV = [
  HEADER,
  `${PREFIX}dest,E2E Import Hotel A,${PREFIX}a,5,100,true,${IMG_A}`,
  `${PREFIX}dest,E2E Import Hotel B,${PREFIX}b,4,50,false,${IMG_B}`,
  `${PREFIX}dest,,${PREFIX}c,3,20,false,`, // invalid: a hotel must have a name
].join("\n");

/**
 * Hotel spreadsheet import end to end (Module C, feature 9.1; AC-35.1; D-181). A Super Admin uploads the
 * raw CSV to `POST /hotels-admin/imports/hotels`; the preview writes nothing and reports what importing
 * would do; importing that preview by its job id creates the valid hotels (and their destination) with the
 * invalid row reported by line and field; previewing and importing the same file again changes nothing
 * and says so; the staff detail carries the RESTRICTED internal fields the client view hides. The
 * safe-import rules have their own suites (hotel-import.e2e-spec.ts, hotel-import-apply.e2e-spec.ts).
 */
describe("Hotel import (e2e)", () => {
  let app: NestExpressApplication;
  let mint: (subject: string) => Promise<string>;
  let prisma: PrismaService;

  async function removeFixtures(): Promise<void> {
    const hotels = await prisma.hotel.findMany({
      where: { slug: { startsWith: PREFIX } },
      select: { id: true },
    });
    const ids = hotels.map((hotel) => hotel.id);
    if (ids.length > 0) {
      const media = await prisma.mediaAsset.findMany({
        where: { ownerType: "hotel", ownerId: { in: ids } },
        select: { id: true },
      });
      await removeAuditEvents(prisma, {
        where: {
          OR: [
            { entityType: "hotel", entityId: { in: ids } },
            { entityType: "media_asset", entityId: { in: media.map((m) => m.id) } },
          ],
        },
      });
      await prisma.mediaAsset.deleteMany({ where: { ownerType: "hotel", ownerId: { in: ids } } });
      await prisma.hotel.deleteMany({ where: { id: { in: ids } } });
    }
    const destinations = await prisma.destination.findMany({
      where: { slug: { startsWith: PREFIX } },
      select: { id: true },
    });
    await removeAuditEvents(prisma, {
      where: { entityType: "destination", entityId: { in: destinations.map(({ id }) => id) } },
    });
    await prisma.destination.deleteMany({ where: { slug: { startsWith: PREFIX } } });
  }

  beforeAll(async () => {
    ({ app, mint } = await startApi());
    // The suite puts hotels in the demo beyond the seeded set: raise its limits meanwhile (D-207).
    await setDemoLimits(app, ROOMY_DEMO);
    prisma = app.get(PrismaService);
    await removeFixtures();
  });

  afterAll(async () => {
    await removeFixtures();
    await setDemoLimits(app, null);
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const sa = async () => `Bearer ${await mint("local:admin")}`;
  const countImported = () => prisma.hotel.count({ where: { slug: { startsWith: PREFIX } } });
  const importFile = async (csv: string) =>
    importCalls(app).previewAndApply(await sa(), "hotels", csv);

  it("previews and reports what importing would do, without writing anything", async () => {
    const res = await importCalls(app)
      .preview(await sa(), "hotels", CSV, "text/csv")
      .expect(200);
    expect(res.body.data).toMatchObject({
      dryRun: true,
      applied: false,
      totalRows: 3,
      created: 2,
      updated: 0,
      unchanged: 0,
      destinationsCreated: 1,
      mediaRegistered: 2, // what importing would register: both valid rows carry an imageRef
    });
    expect(res.body.data.rows.map((row: { outcome: string }) => row.outcome)).toEqual([
      "create",
      "create",
      "error",
    ]);
    expect(res.body.data.rejected).toHaveLength(1);
    expect(res.body.data.rejected[0]).toMatchObject({ line: 4 });
    expect(res.body.data.rejected[0].errors[0].field).toBe("name");
    expect(await countImported()).toBe(0);
    // Nothing reached the data layer, media included — proven at the DB, not just the response's 0.
    const hotelsAfter = await prisma.hotel.findMany({
      where: { slug: { startsWith: PREFIX } },
      select: { id: true },
    });
    const mediaAfter = await prisma.mediaAsset.count({
      where: { ownerType: "hotel", ownerId: { in: hotelsAfter.map((h) => h.id) } },
    });
    expect(mediaAfter).toBe(0);
  });

  it("imports the preview's valid rows by its job id and reports the invalid one (AC-35.1)", async () => {
    const res = await importFile(CSV);
    expect(res.body.data).toMatchObject({
      dryRun: false,
      applied: true,
      totalRows: 3,
      created: 2,
      updated: 0,
      destinationsCreated: 1,
      mediaRegistered: 2, // both valid rows carried an imageRef (slice 5b)
    });
    expect(res.body.data.rejected).toHaveLength(1);
    expect(await countImported()).toBe(2);

    // The import_jobs record stored the counts and the error report (AC-35.1).
    const job = await prisma.importJob.findUniqueOrThrow({
      where: { id: res.body.data.importJobId },
    });
    expect(job.status).toBe("applied");
    expect(job.rowCount).toBe(3);
    expect(job.errorReportJson).not.toBeNull();

    // A per-row audit event was written for each applied hotel (AC-21 / AC-35.1).
    const hotelA = await prisma.hotel.findFirstOrThrow({ where: { slug: `${PREFIX}a` } });
    const audits = await prisma.auditEvent.count({
      where: { entityType: "hotel", entityId: hotelA.id, action: "create" },
    });
    expect(audits).toBe(1);

    // slice 5b: the import registered a PENDING, internal image for hotel A from its imageRef — never
    // client-visible (consent_required) and with NO client-facing caption (the reference is internal, kept
    // only in the audit event); the real bytes/size/caption arrive when the media team uploads. IMG_A ends
    // .jpg, so mimeForRef recorded image/jpeg.
    const mediaA = await prisma.mediaAsset.findFirstOrThrow({
      where: { ownerType: "hotel", ownerId: hotelA.id },
    });
    expect(mediaA).toMatchObject({
      kind: "image",
      scanStatus: "pending",
      visibility: "internal",
      rightsStatus: "consent_required",
      caption: null,
      mimeType: "image/jpeg",
      sizeBytes: 0,
    });
    // The media create is audited, with the internal reference recorded in the append-only event (AC-21).
    const mediaAudit = await prisma.auditEvent.findFirstOrThrow({
      where: { entityType: "media_asset", entityId: mediaA.id, action: "create" },
    });
    expect(mediaAudit.afterJson).toMatchObject({ source: "import", ref: IMG_A });

    // Row B's reference ended .png, so mimeForRef recorded image/png (the extension -> mime mapping).
    const hotelB = await prisma.hotel.findFirstOrThrow({ where: { slug: `${PREFIX}b` } });
    const mediaB = await prisma.mediaAsset.findFirstOrThrow({
      where: { ownerType: "hotel", ownerId: hotelB.id },
    });
    expect(mediaB).toMatchObject({ mimeType: "image/png", caption: null, scanStatus: "pending" });
  });

  it("exposes the RESTRICTED internal fields on the staff detail", async () => {
    const hotel = await prisma.hotel.findFirstOrThrow({ where: { slug: `${PREFIX}a` } });
    const res = await http()
      .get(`/hotels-admin/hotels/${hotel.id}`)
      .set("Authorization", await sa())
      .expect(200);
    expect(res.body.data).toMatchObject({ slug: `${PREFIX}a`, demoVisible: true });
    expect(res.body.data.destination.slug).toBe(`${PREFIX}dest`);
    expect(res.body.data).toHaveProperty("internalNotes"); // staff see RESTRICTED-NOTES (null here)
    expect(res.body.data.rooms).toEqual([]);
    expect(res.body.data.venues).toEqual([]);
  });

  it("is idempotent — importing the same file again writes nothing (applied: false), the job still applied", async () => {
    // Its preview already says so: the rows match and their images are registered (D-181).
    const preview = await importCalls(app)
      .preview(await sa(), "hotels", CSV)
      .expect(200);
    expect(preview.body.data).toMatchObject({ created: 0, updated: 0, mediaRegistered: 0 });
    const res = await importFile(CSV);
    expect(res.body.data).toMatchObject({
      applied: false,
      created: 0,
      updated: 0,
      unchanged: 2,
      destinationsCreated: 0,
      mediaRegistered: 0, // the pending images already exist — a re-run registers none again (slice 5b)
    });
    expect(await countImported()).toBe(2);
    const job = await prisma.importJob.findUniqueOrThrow({
      where: { id: res.body.data.importJobId },
    });
    expect(job.status).toBe("applied");
    // The re-run did not duplicate hotel A's pending image (idempotent on the deterministic import key).
    const hotelA = await prisma.hotel.findFirstOrThrow({ where: { slug: `${PREFIX}a` } });
    const mediaCount = await prisma.mediaAsset.count({
      where: { ownerType: "hotel", ownerId: hotelA.id },
    });
    expect(mediaCount).toBe(1);
    // An unchanged row is not written, so it leaves no audit event either.
    const updates = await prisma.auditEvent.count({
      where: { entityType: "hotel", entityId: hotelA.id, action: "update" },
    });
    expect(updates).toBe(0);
  });

  it("updates a destination and rejects a slug change (slug is immutable)", async () => {
    const dest = await prisma.destination.findFirstOrThrow({ where: { slug: `${PREFIX}dest` } });
    const res = await http()
      .patch(`/hotels-admin/destinations/${dest.id}`)
      .set("Authorization", await sa())
      .send({ publicVisible: true, description: "Imported destination" })
      .expect(200);
    expect(res.body.data).toMatchObject({
      slug: `${PREFIX}dest`,
      publicVisible: true,
      description: "Imported destination",
    });
    await http()
      .patch(`/hotels-admin/destinations/${dest.id}`)
      .set("Authorization", await sa())
      .send({ slug: "renamed" })
      .expect(400);
  });

  it("pages the staff catalogue by name with a cursor, no hotel twice and none missed", async () => {
    const page = async (cursor?: string) => {
      const res = await http()
        .get("/hotels-admin/hotels")
        .query({ q: "E2E Import Hotel", limit: 1, ...(cursor ? { cursor } : {}) })
        .set("Authorization", await sa())
        .expect(200);
      const data: { items: { name: string }[]; nextCursor: string | null } = res.body.data;
      return data;
    };
    const first = await page();
    expect(first.items.map((hotel) => hotel.name)).toEqual(["E2E Import Hotel A"]);
    expect(first.nextCursor).not.toBeNull();
    const second = await page(first.nextCursor ?? undefined);
    expect(second.items.map((hotel) => hotel.name)).toEqual(["E2E Import Hotel B"]);
    expect(second.nextCursor).toBeNull();
  });

  // Last in the file: it deletes imported hotel B, which the re-run above still expects to update.
  it("lists each destination with the count of its hotels, a deleted hotel left out (TW-20)", async () => {
    const created = await http()
      .post("/hotels-admin/destinations")
      .set("Authorization", await sa())
      .send({ name: "E2E Import Empty", slug: `${PREFIX}empty` })
      .expect(201);
    expect(created.body.data).toMatchObject({ slug: `${PREFIX}empty`, status: "draft" });
    expect(created.body.data).not.toHaveProperty("hotelCount"); // only the list carries the count
    const countOf = async (slug: string): Promise<unknown> => {
      const res = await http()
        .get("/hotels-admin/destinations")
        .set("Authorization", await sa())
        .expect(200);
      const items: { slug: string; hotelCount: number }[] = res.body.data.items;
      return items.find((item) => item.slug === slug)?.hotelCount;
    };
    expect(await countOf(`${PREFIX}dest`)).toBe(2);
    expect(await countOf(`${PREFIX}empty`)).toBe(0);
    const hotelB = await prisma.hotel.findFirstOrThrow({ where: { slug: `${PREFIX}b` } });
    await http()
      .delete(`/hotels-admin/hotels/${hotelB.id}`)
      .set("Authorization", await sa())
      .expect(200);
    expect(await countOf(`${PREFIX}dest`)).toBe(1);
  });
});
