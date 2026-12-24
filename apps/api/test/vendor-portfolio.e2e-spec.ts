import type { VendorClientView, VendorMediaItem, VendorMediaPage } from "@ampm/core";
import sharp from "sharp";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { LocalIdentityAdapter } from "../src/identity/local.adapter.js";
import { auditsOf, NOBODY } from "./functions-suite.js";
import { CLIENT, FA, HT, PM, SA, startVendors, type VendorsSuite } from "./vendors-suite.js";

/**
 * Pictures of a vendor's work, and the vendor as a family is shown it (TW-61, phase 2 slice 4b, D-329): the
 * Vendor Coordinator adds them, and a family sees one only once AMPM may use it (GP-20, AC-08.5).
 */
describe("A vendor's portfolio (e2e)", () => {
  let vendors: VendorsSuite;
  let vendorId: string;
  const PICTURE = { kind: "image", mimeType: "image/jpeg", sizeBytes: 4 } as const;

  const add = async (body: object = {}, id = vendorId): Promise<VendorMediaItem> => {
    const res = await vendors.at(vendors.vc, "post", id, "/portfolio", { ...PICTURE, ...body });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    return res.body.data;
  };
  const send = async (subject: string, mediaId: string, bytes?: Buffer, id = vendorId) => {
    const adapter = new LocalIdentityAdapter(process.env["IDENTITY_LOCAL_SECRET"] ?? "");
    const background = { r: 200, g: 120, b: 40 };
    const picture = sharp({ create: { width: 24, height: 16, channels: 3, background } });
    return request(vendors.suite.app.getHttpServer())
      .post(`/vendors-admin/vendors/${id}/portfolio/${mediaId}/upload`)
      .set("authorization", `Bearer ${await adapter.mint(subject)}`)
      .set("content-type", "application/octet-stream")
      .send(bytes ?? (await picture.jpeg().toBuffer()));
  };
  const familySees = async (id = vendorId): Promise<VendorClientView> =>
    (await vendors.at(PM, "get", id, "/client-view")).body.data;

  beforeAll(async () => {
    vendors = await startVendors("E2E-Portfolio");
    const film = vendors.category("videography");
    const vendor = await vendors.add("Monsoon Frames", {
      otherCategoryIds: [film],
      baseCity: "Udaipur",
      serviceArea: "All of Rajasthan",
      descriptionClient: "Two photographers and a film crew.",
      website: "https://monsoonframes.example",
      instagramHandle: "monsoonframes",
      gstin: "08ABCDE1234F1Z5",
    });
    vendorId = vendor.id;
  });

  afterAll(async () => {
    await vendors.suite.close();
  });

  it("holds a picture back until AMPM may use it, then shows it to families and on the list", async () => {
    const added = await add({ caption: "The baraat at dusk" });
    expect(added).toMatchObject({
      visibility: "internal",
      rightsStatus: "consent_required",
      scanStatus: "pending",
      thumbnailUrl: null,
    });
    const sent = await send(vendors.vc, added.id);
    expect(sent.status, JSON.stringify(sent.body)).toBe(200);
    expect(sent.body.data).toMatchObject({
      scanStatus: "clean",
      thumbnailUrl: expect.stringContaining("/media/blob?"),
    });
    expect((await familySees()).gallery).toEqual([]);

    const at = `/portfolio/${added.id}`;
    const early = await vendors.at(vendors.vc, "patch", vendorId, at, { visibility: "client" });
    expect(early.status).toBe(409);
    const cleared = { visibility: "client", rightsStatus: "consent_obtained" };
    const shown = await vendors.at(vendors.vc, "patch", vendorId, at, cleared);
    expect(shown.body.data).toMatchObject(cleared);

    const { gallery } = await familySees();
    expect(gallery).toMatchObject([{ id: added.id, caption: "The baraat at dusk" }]);
    const link = await request(vendors.suite.app.getHttpServer()).get(gallery[0]!.webUrl);
    expect(link.status).toBe(200);
    const [listed] = await vendors.list(FA, { search: "Monsoon Frames" });
    expect(listed!.coverUrl).toContain("/media/blob?");

    const audits = await auditsOf(vendors.suite, added.id);
    expect(audits.map(({ action }) => action)).toEqual(["create", "update", "update"]);
  });

  it("shows a family what the vendor does, and nothing AMPM keeps to itself", async () => {
    expect(await familySees()).toEqual({
      id: vendorId,
      name: vendors.named("Monsoon Frames"),
      categories: ["Photography", "Videography"],
      baseCity: "Udaipur",
      serviceArea: "All of Rajasthan",
      description: "Two photographers and a film crew.",
      gallery: expect.any(Array),
      videos: [],
    });
  });

  it("is kept by the Vendor Coordinator and the Super Admin, and looked at by a Project Manager", async () => {
    const { id } = await add();
    const read = async (subject: string) =>
      (await vendors.at(subject, "get", vendorId, "/portfolio")).status;
    expect([await read(SA), await read(vendors.vc), await read(PM)]).toEqual([200, 200, 200]);
    expect((await vendors.at(PM, "post", vendorId, "/portfolio", PICTURE)).status).toBe(403);
    expect((await send(PM, id)).status).toBe(403);
    expect((await vendors.at(PM, "delete", vendorId, `/portfolio/${id}`)).status).toBe(403);
    // Hotels' pictures are the Hotel team's, a vendor's never; and Finance reads no pictures.
    for (const subject of [HT, FA, CLIENT]) {
      expect((await vendors.at(subject, "get", vendorId, "/portfolio")).status, subject).toBe(404);
      const change = await vendors.at(subject, "patch", vendorId, `/portfolio/${id}`, {
        caption: "Mine",
      });
      expect(change.status, subject).toBe(404);
    }
    expect((await vendors.at(CLIENT, "get", vendorId, "/client-view")).status).toBe(404);
  });

  it("reaches a picture through its own vendor alone, never the hotels' way in", async () => {
    const { id } = await add({ caption: "Ours" });
    const other = await vendors.add("Someone Else");
    const elsewhere = `/portfolio/${id}`;
    const { vc } = vendors;
    expect((await vendors.at(vc, "patch", other.id, elsewhere, { caption: "X" })).status).toBe(404);
    expect((await vendors.at(vc, "delete", other.id, elsewhere)).status).toBe(404);
    expect((await send(vc, id, undefined, other.id)).status).toBe(404);
    expect((await vendors.at(vc, "get", NOBODY, "/portfolio")).status).toBe(404);

    const { call } = vendors.suite;
    for (const subject of [SA, HT]) {
      expect((await call(subject, "get", `/media/${id}`)).status).toBe(404);
      expect((await call(subject, "patch", `/media/${id}`, { caption: "X" })).status).toBe(404);
      expect((await call(subject, "delete", `/media/${id}`)).status).toBe(404);
      const listed = await call(subject, "get", `/media?ownerType=vendor&ownerId=${vendorId}`);
      expect(listed.body.data).toEqual({ items: [], nextCursor: null });
    }
  });

  it("takes a picture off, and refuses a file that is not one", async () => {
    const { id } = await add();
    expect((await send(vendors.vc, id, Buffer.from("%PDF-1.4\n%%EOF\n"))).status).toBe(415);
    const before: VendorMediaPage = (await vendors.at(SA, "get", vendorId, "/portfolio")).body.data;
    expect(before.items.map((item) => item.id)).toContain(id);
    const removed = await vendors.at(vendors.vc, "delete", vendorId, `/portfolio/${id}`);
    expect(removed.body.data).toEqual({ id });
    const after: VendorMediaPage = (await vendors.at(SA, "get", vendorId, "/portfolio")).body.data;
    expect(after.items.map((item) => item.id)).not.toContain(id);
  });
});
