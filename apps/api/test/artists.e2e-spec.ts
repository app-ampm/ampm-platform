import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { LocalIdentityAdapter } from "../src/identity/local.adapter.js";
import { faultsOf, messageOf, NOBODY } from "./functions-suite.js";
import { closedMeanwhile } from "./locks.js";
import { startProduction, type ProductionSuite } from "./production-suite.js";
import { PAPER } from "./vendors-suite.js";
import type { WeddingDaySuite } from "./wedding-day-suite.js";
import { WEDDINGS, YEAR, type Login } from "./weddings-suite.js";

const PM = "local:pm";
const FA = "local:fa";
const ADMIN = "local:admin";
const EVENING = `${YEAR}-11-21T17:00:00.000Z`;

/** Who performs at a function, and apart from it what each act is paid (TW-64, A-4, D-405). */
describe("Artists (e2e)", () => {
  let day: WeddingDaySuite;
  let vendors: Login;
  let hospitality: Login;
  let creative: Login;
  let id: string;
  let read: ProductionSuite["read"];
  let act: ProductionSuite["act"];
  let actOf: ProductionSuite["actOf"];
  let thing: ProductionSuite["thing"];

  beforeAll(async () => {
    const production = await startProduction("E2E-Artists");
    ({ day, vendors, hospitality, creative, read, act, actOf, thing } = production);
    id = production.stage.projectId;
  });
  afterAll(async () => day.suite.close());

  describe("an act", () => {
    it("is held only once somebody is found for it, and moves with the version it was seen at", async () => {
      const made = await act({ artistName: null });
      expect(made).toMatchObject({ status: "enquiry", artistName: null, version: 1 });
      const path = `/production/artists/${made.id}`;
      const nobody = await day.on(PM, "put", id, `${path}/status`, { status: "held", version: 1 });
      expect([nobody.status, messageOf(nobody)]).toEqual([409, "Say who performs first"]);

      const optionId = await day.vendorOn(id, "Dhol House");
      const named = await day.on(vendors.subject, "patch", id, path, { vendorOptionId: optionId });
      expect(named.status, JSON.stringify(named.body)).toBe(200);
      const old = await day.on(PM, "put", id, `${path}/status`, { status: "held", version: 1 });
      expect(old.status).toBe(409);
      const held = await day.on(PM, "put", id, `${path}/status`, { status: "held", version: 2 });
      expect(held.status).toBe(200);
      // Told twice, as a phone may after a time without a signal.
      const again = await day.on(PM, "put", id, `${path}/status`, { status: "held", version: 2 });
      expect(again.status).toBe(200);
      const row = (await read()).artists.find((artist) => artist.id === made.id);
      expect(row).toMatchObject({
        status: "held",
        version: 3,
        vendor: { optionId, name: "E2E-Artists Dhol House" },
      });
      const cleared = await day.on(PM, "patch", id, path, { vendorOptionId: null });
      expect([cleared.status, Object.keys(faultsOf(cleared))]).toEqual([400, ["artistName"]]);
    });

    it("ends after it starts, and stands by when it performs", async () => {
      const late = actOf({ startsAt: EVENING, endsAt: `${YEAR}-11-21T16:00:00.000Z` });
      const refused = await day.on(PM, "post", id, "/production/artists", late);
      expect([refused.status, Object.keys(faultsOf(refused))]).toEqual([400, ["endsAt"]]);
      const early = `${YEAR}-11-21T11:00:00.000Z`;
      const second = await act({ startsAt: EVENING });
      const first = await act({ startsAt: early });
      const order = (await read()).artists.map((artist) => artist.id);
      expect(order.indexOf(first.id)).toBeLessThan(order.indexOf(second.id));
    });

    it("keeps its rider and its other papers, for the team alone", async () => {
      const made = await act({ performance: "With papers" });
      const path = `/production/artists/${made.id}/files`;
      const adapter = new LocalIdentityAdapter(process.env["IDENTITY_LOCAL_SECRET"] ?? "");
      const send = async (subject: string) =>
        request(day.suite.app.getHttpServer())
          .post(`${WEDDINGS}/${id}${path}?title=Rider&isRider=true`)
          .set("authorization", `Bearer ${await adapter.mint(subject)}`)
          .set("content-type", "application/octet-stream")
          .send(PAPER);
      expect((await send(hospitality.subject)).status).toBe(403);
      const sent = await send(vendors.subject);
      expect(sent.status, JSON.stringify(sent.body)).toBe(201);
      const file = (await read()).artists.find((artist) => artist.id === made.id)?.files[0];
      expect(file).toMatchObject({ title: "Rider", isRider: true });
      const link = `${path}/${file?.id ?? NOBODY}`;
      const opened = await day.on(hospitality.subject, "post", id, `${link}/link`);
      expect([opened.status, typeof opened.body.data.url]).toEqual([201, "string"]);
      const gone = await day.on(PM, "delete", id, link);
      expect(gone.status).toBe(200);
      expect((await day.on(PM, "post", id, `${link}/link`)).status).toBe(404);

      // The wedding is closed in the moment somebody adds one or takes one off: neither happens.
      const { prisma } = day.suite;
      const last = (await send(vendors.subject)).status;
      const kept = (await read()).artists.find((artist) => artist.id === made.id)?.files[0];
      expect([last, kept?.title]).toEqual([201, "Rider"]);
      const { status } = await prisma.weddingProject.findUniqueOrThrow({ where: { id } });
      for (const change of [
        () => day.on(PM, "delete", id, `${path}/${kept?.id ?? NOBODY}`),
        () => send(vendors.subject),
      ]) {
        const res = await closedMeanwhile(prisma, id, change);
        expect([res.status, messageOf(res)]).toEqual([409, "This wedding is closed"]);
        await prisma.weddingProject.update({ where: { id }, data: { status, closedAt: null } });
      }
      const still = (await read()).artists.find((artist) => artist.id === made.id)?.files;
      expect(still?.map((one) => one.id)).toEqual([kept?.id]);
    });
  });

  describe("what an act is paid (A-4)", () => {
    const FEE = { fee: { minor: 73_511_900, currency: "INR" as const } };

    it("is written by the Vendor Coordinator and read by those who read AMPM's costs", async () => {
      const made = await act({ performance: "Paid" });
      const path = `/production/artists/${made.id}/fee`;
      expect((await day.on(PM, "put", id, path, FEE)).status).toBe(403);
      const set = await day.on(vendors.subject, "put", id, path, FEE);
      expect(set.status, JSON.stringify(set.body)).toBe(200);
      const fees = (subject: string) => day.on(subject, "get", id, "/production/artists/fees");
      for (const subject of [ADMIN, PM, vendors.subject, FA]) {
        const { items } = (await fees(subject)).body.data;
        expect(items, subject).toContainEqual({ artistId: made.id, ...FEE });
      }
      for (const { subject } of [hospitality, creative]) {
        expect((await fees(subject)).status).toBe(403);
      }
      expect((await fees(day.rsvp.subject)).status).toBe(404);
    });

    it("is in no other answer, whoever asks", async () => {
      for (const subject of [ADMIN, PM, vendors.subject, hospitality.subject, creative.subject]) {
        const res = await day.on(subject, "get", id, "/production");
        const text = JSON.stringify(res.body);
        expect(res.status).toBe(200);
        expect(text).toContain("Paid");
        // A field's name, not three letters in the middle of an id.
        expect(text).not.toMatch(/735119|73511900|"\w*[fF]ee\w*":/);
      }
    });
  });

  it("is read by the wedding's team as §5.8 says, and by no family", async () => {
    const made = await thing({ description: "Stage 24 by 16" });
    const itemPath = `/production/items/${made.id}`;
    // Creative reads, and changes nothing; Hospitality changes things and no act.
    expect((await day.on(creative.subject, "patch", id, itemPath, { quantity: 2 })).status).toBe(
      403,
    );
    const { subject: hl } = hospitality;
    expect((await day.on(hl, "patch", id, itemPath, { quantity: 2 })).status).toBe(200);
    expect((await day.on(hl, "post", id, "/production/artists", actOf())).status).toBe(403);
    // Only the Super Admin takes one away.
    expect((await day.on(PM, "delete", id, itemPath)).status).toBe(403);
    expect((await day.on(ADMIN, "delete", id, itemPath)).status).toBe(200);
    expect((await read()).items.map((item) => item.id)).not.toContain(made.id);
    // Those whose role has none of it, and a family.
    const kiara = await day.suite.family("kiara", id);
    for (const subject of [day.rsvp.subject, kiara.subject]) {
      expect((await day.on(subject, "get", id, "/production")).status).toBe(404);
    }
  });
});
