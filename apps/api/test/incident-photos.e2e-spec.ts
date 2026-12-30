import { randomUUID } from "node:crypto";

import type { Incident, IncidentPhotoSent } from "@ampm/core";
import sharp from "sharp";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { LocalIdentityAdapter } from "../src/identity/local.adapter.js";
import { jpeg } from "./designs-suite.js";
import { auditsOf, messageOf } from "./functions-suite.js";
import { filesOf } from "./photo-files.js";
import { incidentsOf, PAGE, PM } from "./incidents-suite.js";
import { startWeddingDay, type WeddingDaySuite } from "./wedding-day-suite.js";
import type { Login } from "./weddings-suite.js";

/** A photo as a phone writes it: where it was taken is in its file. */
const withPlace = (): Promise<Buffer> =>
  sharp({
    create: { width: 3000, height: 1500, channels: 3, background: { r: 136, g: 68, b: 34 } },
  })
    .withExif({
      IFD0: { Make: "TestCam" },
      IFD3: { GPSLatitudeRef: "N", GPSLatitude: "24/1 34/1 0/1" },
    })
    .jpeg()
    .toBuffer();

/** What was photographed of an incident, by the id it got where it was taken (TW-75, D-416). */
describe("Photos of an incident (e2e)", () => {
  let day: WeddingDaySuite;
  let on: ReturnType<typeof incidentsOf>;
  let hanna: Login;
  let sana: Login;
  let projectId: string;
  let incident: Incident;

  const send = async (
    who: Login | string,
    photoId: string,
    {
      bytes,
      at = incident.id,
      ...said
    }: Partial<IncidentPhotoSent> & { bytes?: Buffer; at?: string } = {},
  ) => {
    const subject = typeof who === "string" ? who : who.subject;
    const adapter = new LocalIdentityAdapter(process.env["IDENTITY_LOCAL_SECRET"] ?? "");
    const now = new Date().toISOString();
    const madeBy = await day.suite.userId(subject);
    return request(day.suite.app.getHttpServer())
      .post(`/projects-admin/weddings/${projectId}${PAGE}/${at}/photos/${photoId}`)
      .query({ takenAt: now, sentAt: now, madeBy, ...said })
      .set("authorization", `Bearer ${await adapter.mint(subject)}`)
      .set("content-type", "application/octet-stream")
      .send(bytes ?? (await jpeg()));
  };
  const taken = async (who: Login | string, ...more: [Parameters<typeof send>[2]?]) => {
    const photoId = randomUUID();
    const res = await send(who, photoId, ...more);
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    return photoId;
  };
  const photos = async () => (await on.now(incident)).photos;
  const off = (subject: string, photoId: string) =>
    day.on(subject, "delete", projectId, `${PAGE}/${incident.id}/photos/${photoId}`);

  beforeAll(async () => {
    day = await startWeddingDay("E2E-IncidentPhotos");
    hanna = await day.suite.staff("Hanna", "hospitality");
    sana = await day.suite.staff("Sana", "creative");
    const at = await day.dayWedding("E2E-IncidentPhotos Asha", hanna, sana);
    projectId = at.projectId;
    on = incidentsOf(day, at);
    incident = await on.report({ title: "A pipe leaks" });
  });
  afterAll(() => day.suite.close());

  it("keeps one small and upright, without where it was taken, for whoever reads the incident", async () => {
    const takenAt = new Date(Date.now() - 90 * 60_000).toISOString();
    const id = await taken(hanna, { bytes: await withPlace(), takenAt });
    const [photo] = await photos();
    expect(photo).toMatchObject({ id, by: { id: hanna.userId }, at: takenAt });
    const served = await request(day.suite.app.getHttpServer())
      .get(photo?.webUrl ?? "")
      .buffer(true);
    expect(served.status).toBe(200);
    const row = await day.suite.prisma.mediaAsset.findUniqueOrThrow({ where: { id } });
    expect(row).toMatchObject({
      ownerType: "incident",
      ownerId: incident.id,
      visibility: "internal",
    });
    for (const body of [served.body]) {
      const { exif, width } = await sharp(body).metadata();
      expect(exif).toBeUndefined();
      expect(width).toBe(1600);
    }
    // Not a change of its words: whoever has the incident open changes it all the same.
    expect((await on.now(incident)).version).toBe(incident.version);
    expect((await auditsOf(day.suite, id)).map(({ action }) => action)).toEqual(["create"]);
  });

  it("is there once however often it is sent, at once as well, and not again once it is taken off", async () => {
    const id = randomUUID();
    const both = await Promise.all([send(hanna, id), send(hanna, id)]);
    expect(both.map(({ status }) => status)).toEqual([201, 201]);
    expect((await photos()).filter((each) => each.id === id)).toHaveLength(1);
    expect((await off(hanna.subject, id)).status).toBe(200);
    expect((await photos()).some((each) => each.id === id)).toBe(false);
    expect((await send(hanna, id)).status).toBe(201);
    expect((await photos()).some((each) => each.id === id)).toBe(false);
    expect((await off(hanna.subject, id)).status).toBe(404);
  });

  it("is taken off by whoever took it or runs the wedding", async () => {
    const id = await taken(hanna);
    const files = await filesOf(day, id);
    const refused = await off(sana.subject, id);
    expect([refused.status, messageOf(refused)]).toEqual([
      403,
      "Whoever took it takes it off, or whoever runs the wedding",
    ]);
    await expect(files.stored()).resolves.toBe(3);
    expect((await off(PM, id)).status).toBe(200);
    // It isn't put back, so nothing of it stays on the disk.
    await expect(files.stored()).resolves.toBe(0);
    const actions = (await auditsOf(day.suite, id)).map(({ action }) => action);
    expect(actions).toEqual(["create", "delete"]);
  });

  it("is of an incident of this wedding, by whoever may write about it, and theirs", async () => {
    const id = randomUUID();
    expect((await send(hanna, id, { at: randomUUID() })).status).toBe(404);
    const stranger = await day.suite.staff("Nobody here", "hospitality");
    expect((await send(stranger, id)).status).toBe(404);
    const client = await day.suite.family("Priya", projectId);
    expect((await send(client, id)).status).toBe(404);
    expect((await send("local:fa", id)).status).toBe(404);
    // Sent by a phone with somebody else signed in on it by now: it waits there for whoever took it.
    expect((await send(hanna, id, { madeBy: sana.userId })).status).toBe(503);
    const theirs = await taken(hanna);
    expect((await send(sana, theirs)).status).toBe(404);
    expect((await photos()).some((each) => each.id === id)).toBe(false);
  });

  it("is a picture, and one of ten at most", async () => {
    const wrong = await send(hanna, randomUUID(), { bytes: Buffer.from("%PDF-1.7\n%%EOF\n") });
    expect(wrong.status).toBe(415);
    const other = await on.report({ title: "The stage is wet" });
    incident = other;
    for (let count = 0; count < 10; count += 1) await taken(hanna);
    const eleventh = await send(hanna, randomUUID());
    expect([eleventh.status, messageOf(eleventh)]).toEqual([
      409,
      "An incident holds 10 photos at most",
    ]);
    expect(await photos()).toHaveLength(10);
  });

  it("is of nothing while the wedding day is switched off", async () => {
    await day.weddingDay(false);
    expect((await send(hanna, randomUUID())).status).toBe(404);
    await day.weddingDay(true);
  });
});
