import type { VendorWeddingPage } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { NOBODY } from "./functions-suite.js";
import { startVendorOptions, type VendorOptionsSuite } from "./vendor-options-suite.js";
import { CLIENT, FA, HT, PM, SA, VENDORS } from "./vendors-suite.js";
import type { Login } from "./weddings-suite.js";

const CONTACT = {
  contactName: "Studio desk",
  phone: "98765 43210",
  email: "Desk@Openlens.example",
};
const NOTES = { internalRating: 4, internalNotes: "Came late to two weddings" };
const OWN_NOTE = "Ask for the silent flash";
/** What a family must never be sent of a vendor, wherever it might turn up. */
const PRIVATE =
  /98765|openlens|Studio desk|Came late|silent flash|internal|rating|contact|availab|warning|cancel/i;

/**
 * Who reads a wedding's vendors, and how much of each (AC-08.5, permission-matrix §5.8 and note 18, D-330): the team
 * on its own weddings, a vendor's contact through the wedding that has it, and the family what it was shown.
 */
describe("Who reads a wedding's vendors (e2e)", () => {
  let options: VendorOptionsSuite;
  let id: string;
  let optionId: string;
  let vendorId: string;
  let kiara: Login;
  let hospitality: string;
  let creative: string;

  beforeAll(async () => {
    options = await startVendorOptions("E2E-OptionReads");
    const { vendors, suite, vc } = options;
    id = await options.wedding("Theirs");
    kiara = await options.approver("reads-k", id);
    ({ subject: hospitality } = await suite.staff("hl", "hospitality", id));
    ({ subject: creative } = await suite.staff("cd", "creative", id));
    const option = await options.sent(id, "Open Lens");
    optionId = option.id;
    vendorId = option.vendor.id;
    await vendors.at(vc, "put", vendorId, "/contact", CONTACT);
    await vendors.at(vc, "put", vendorId, "/notes", NOTES);
    await vendors.says(vendorId, "booked");
    await options.at(vc, "patch", id, `/${optionId}`, { internalNotes: OWN_NOTE });
  });
  afterAll(async () => options.suite.close());

  const status = async (subject: string, path = "", projectId = id) =>
    (await options.at(subject, "get", projectId, path)).status;

  it("shows the team its own weddings' vendors, and when each is free to those who may read that", async () => {
    const strange = await options.suite.staff("hl-out", "hospitality");
    const sales = await options.suite.staff("sm", "sales");
    for (const subject of [SA, options.vc, PM, FA, hospitality, creative]) {
      expect(await status(subject), subject).toBe(200);
    }
    expect(await status(strange.subject)).toBe(404);
    for (const subject of [sales.subject, HT, kiara.subject, CLIENT]) {
      expect(await status(subject), subject).toBe(404);
    }
    for (const subject of [SA, options.vc, PM]) {
      const [option] = await options.list(subject, id);
      expect(option, subject).toMatchObject({ days: { warnings: ["booked"] } });
    }
    for (const subject of [FA, hospitality, creative]) {
      const [option] = await options.list(subject, id);
      expect(option, subject).not.toHaveProperty("days");
    }
  });

  it("names those who approve for the family only to whoever writes an answer down", async () => {
    const approvers = async (subject: string) =>
      (await options.at(subject, "get", id)).body.data.approvers;
    for (const subject of [SA, options.vc, PM]) {
      expect(await approvers(subject), subject).toEqual([
        { id: kiara.userId, name: expect.any(String) },
      ]);
    }
    for (const subject of [FA, hospitality, creative]) {
      expect(await approvers(subject), subject).toEqual([]);
    }
  });

  it("lets only the Vendor Coordinator, the Project Manager and the Super Admin change them", async () => {
    const { id: another } = await options.vendors.add("Another");
    for (const subject of [FA, hospitality, creative]) {
      expect((await options.tryOffer(id, [another], {}, subject)).status, subject).toBe(403);
      expect((await options.send(id, [optionId], subject)).status, subject).toBe(403);
    }
  });

  it("gives the Project Manager and Hospitality who to ring through the wedding, and nowhere else", async () => {
    const contact = `/${optionId}/contact`;
    const read = await options.at(PM, "get", id, contact);
    expect(read.body.data).toMatchObject({ contactName: "Studio desk", phone: "+919876543210" });
    expect(await status(hospitality, contact)).toBe(200);
    expect(await status(creative, contact)).toBe(403);
    expect(await status(PM, `/${optionId}/notes`)).toBe(200);
    expect(await status(hospitality, `/${optionId}/notes`)).toBe(403);
    for (const subject of [PM, hospitality]) {
      const direct = await options.vendors.at(subject, "get", vendorId, "/contact");
      expect(direct.status, subject).not.toBe(200);
    }
    const other = await options.wedding("Not on this one");
    expect(await status(PM, contact, other)).toBe(404);
  });

  it("stops giving it once the vendor is off the wedding", async () => {
    const option = await options.sent(id, "Off again");
    const path = `/${option.id}/contact`;
    expect(await status(PM, path)).toBe(200);
    await options.at(options.vc, "post", id, `/${option.id}/cancel`, { reason: "Too dear" });
    expect(await status(PM, path)).toBe(404);
    expect(await status(PM, `/${option.id}/notes`)).toBe(404);
  });

  it("gives a family the name and the work, and nothing the team keeps", async () => {
    const seen = (await options.theirs(kiara, id)).find((option) => option.id === optionId);
    expect(seen).toMatchObject({
      vendor: { name: options.vendors.named("Open Lens"), coverUrl: null },
      standing: "open",
      canDecide: true,
    });
    expect(JSON.stringify(seen)).not.toMatch(PRIVATE);
    const answered = await options.answer(kiara, id, optionId, { decision: "interested" });
    expect(JSON.stringify(answered.body)).not.toMatch(PRIVATE);
  });

  it("says nothing of the wedding to another family, and nothing at all with the workspace off", async () => {
    const stranger = await options.approver("reads-s", await options.wedding("Strangers"));
    const theirs = (who: Login) =>
      options.suite.call(who.subject, "get", `/projects/weddings/${id}/vendors`);
    expect((await theirs(stranger)).status).toBe(404);
    await options.suite.switchTo(false);
    try {
      expect((await theirs(kiara)).status).toBe(404);
      expect(await status(SA)).toBe(404);
      expect((await options.vendors.at(SA, "get", vendorId, "/weddings")).status).toBe(404);
    } finally {
      await options.suite.switchTo(true);
    }
  });

  describe("on the vendor's own page", () => {
    const weddings = async (subject: string, query = "") => {
      const res = await options.vendors.at(subject, "get", vendorId, `/weddings${query}`);
      expect(res.status, JSON.stringify(res.body)).toBe(200);
      return res.body.data as VendorWeddingPage;
    };

    it("lists the weddings its reader reaches, the latest first, a page at a time", async () => {
      const dates = { dateFrom: "2031-02-01", dateTo: "2031-02-02" };
      const lead = { projectLeadUserId: await options.suite.userId(SA) };
      const other = await options.wedding("Later", { ...dates, ...lead });
      await options.offer(other, [vendorId]);
      const names = ({ items }: VendorWeddingPage) => items.map(({ wedding }) => wedding.id);
      const all = await weddings(SA);
      expect(names(all)).toEqual([other, id]);
      expect(all.items[0]).toMatchObject({ from: dates.dateFrom, isPresented: false });
      expect(names(await weddings(options.vc))).toEqual([other, id]);
      expect(names(await weddings(PM))).toEqual([id]);
      expect(names(await weddings(hospitality))).toEqual([id]);
      const first = await weddings(SA, "?limit=1");
      expect(names(first)).toEqual([other]);
      expect(names(await weddings(SA, `?limit=1&cursor=${first.nextCursor}`))).toEqual([id]);
    });

    it("answers nobody who reads no wedding's vendors, nor for a vendor that isn't there", async () => {
      expect((await options.vendors.at(HT, "get", vendorId, "/weddings")).status).toBe(404);
      expect((await options.vendors.at(CLIENT, "get", vendorId, "/weddings")).status).toBe(404);
      expect((await options.vendors.at(SA, "get", NOBODY, "/weddings")).status).toBe(404);
    });

    it("keeps a vendor that was put on a wedding on the list", async () => {
      const res = await options.vendors.at(options.vc, "delete", vendorId);
      expect(res.status).toBe(409);
      expect(res.body.error.message).toContain("Not now");
      expect((await options.suite.call(SA, "get", `${VENDORS}/${vendorId}`)).status).toBe(200);
    });
  });
});
