import { indiaDate, type VendorAvailabilityWindow } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { auditsOf, faultsOf, NOBODY } from "./functions-suite.js";
import { DAYS, PM, SA, startVendors, VENDORS, type VendorsSuite } from "./vendors-suite.js";
import { YEAR } from "./weddings-suite.js";

const TAG = "E2E-VendorDays";
const DAY_MS = 24 * 60 * 60 * 1000;

/** When a vendor is free (GP-21, phase 2 slice 4a, D-328): what it said, who heard it, and how old that is. */
describe("When a vendor is free (e2e)", () => {
  let vendors: VendorsSuite;

  beforeAll(async () => {
    vendors = await startVendors(TAG);
  });

  afterAll(async () => {
    await vendors.suite.close();
  });

  const windows = async (id: string, subject = PM): Promise<VendorAvailabilityWindow[]> =>
    (await vendors.at(subject, "get", id, "/availability")).body.data.items;
  /** Makes AMPM have heard it some days ago. */
  const age = (windowId: string, days: number) =>
    vendors.suite.prisma.vendorAvailability.update({
      where: { id: windowId },
      data: { verifiedAt: new Date(Date.now() - days * DAY_MS) },
    });

  it("is written down with who heard it and when, the soonest days first", async () => {
    const { id } = await vendors.add("Writes Down");
    await vendors.says(id, "booked", { source: "Their manager, by phone", note: "A wedding" });
    await vendors.says(id, "available", { dateFrom: `${YEAR}-10-01`, dateTo: `${YEAR}-10-31` });
    const [october, november] = await windows(id);
    expect(october).toMatchObject({ status: "available", dateFrom: `${YEAR}-10-01` });
    expect(november).toMatchObject({
      dateFrom: DAYS.from,
      dateTo: DAYS.to,
      status: "booked",
      source: "Their manager, by phone",
      note: "A wedding",
      verifiedBy: { name: `${TAG} vc` },
      isStale: false,
    });
  });

  it("stands as heard when only the note is put right, and as heard anew when the days move", async () => {
    const { id } = await vendors.add("Changes Its Mind");
    const { id: windowId } = await vendors.says(id, "tentative");
    await age(windowId, 40);
    const change = async (subject: string, body: object) =>
      (await vendors.at(subject, "patch", id, `/availability/${windowId}`, body)).body
        .data as VendorAvailabilityWindow;

    const noted = await change(SA, { note: "Until Friday" });
    expect(noted).toMatchObject({ isStale: true, verifiedBy: { name: `${TAG} vc` } });
    const free = await change(SA, { status: "available" });
    expect(free).toMatchObject({ status: "available", note: "Until Friday", isStale: false });
    expect(free.verifiedBy.name).not.toBe(`${TAG} vc`);
  });

  it("is fresh again once somebody asked and it is still so", async () => {
    const { id } = await vendors.add("Still So");
    const { id: windowId } = await vendors.says(id, "available");
    await age(windowId, 31);
    expect((await windows(id))[0]).toMatchObject({ isStale: true });
    const res = await vendors.at(vendors.vc, "post", id, `/availability/${windowId}/confirm`);
    expect(res.status).toBe(200);
    expect((await windows(id))[0]).toMatchObject({ isStale: false, status: "available" });
    const audits = await auditsOf(vendors.suite, id);
    expect(audits.map(({ action }) => action)).toEqual(["create", "create", "update"]);
  });

  it("refuses days that run backwards, days that are over, and a window of another vendor", async () => {
    const { id } = await vendors.add("Backwards");
    const { id: other } = await vendors.add("Somebody Else");
    const { id: windowId } = await vendors.says(id, "booked");
    const path = `/availability/${windowId}`;
    const back = await vendors.at(vendors.vc, "patch", id, path, { dateTo: `${YEAR}-11-19` });
    expect(faultsOf(back)).toEqual({ dateTo: "The last day cannot come before the first" });
    const yesterday = indiaDate(new Date(), -1).toISOString().slice(0, 10);
    const over = { dateFrom: yesterday, dateTo: yesterday, status: "available" };
    const past = await vendors.at(vendors.vc, "post", id, "/availability", over);
    expect(faultsOf(past)).toEqual({ dateTo: "These days are over already" });
    const elsewhere = await vendors.at(vendors.vc, "patch", other, path, { note: "x" });
    expect(elsewhere.status).toBe(404);
    const nobody = await vendors.at(vendors.vc, "post", NOBODY, "/availability", {
      ...over,
      dateTo: DAYS.to,
    });
    expect(nobody.status).toBe(404);
  });

  describe("on the list, for the days somebody needs", () => {
    const over = (subject: string, extra: Record<string, string> = {}) =>
      vendors.list(subject, { search: `${TAG} Asked`, ...DAYS, ...extra });
    const short = (name: string) => name.replace(`${TAG} Asked `, "");

    beforeAll(async () => {
      const free = await vendors.add("Asked Free");
      const { id: aged } = await vendors.says(free.id, "available", { dateFrom: `${YEAR}-11-01` });
      await age(aged, 45);
      const booked = await vendors.add("Asked Booked");
      await vendors.says(booked.id, "available", { dateFrom: `${YEAR}-11-01` });
      await vendors.says(booked.id, "booked", { dateFrom: DAYS.to });
      await vendors.add("Asked Nobody");
      const part = await vendors.add("Asked Partly");
      await vendors.says(part.id, "available", { dateTo: DAYS.from });
    });

    it("says of each what it said of every one of them, and how old that is", async () => {
      const items = await over(PM);
      const said = items.map((item) => [
        short(item.name),
        "availability" in item ? (item.availability?.status ?? null) : undefined,
      ]);
      expect(said).toEqual([
        ["Booked", "booked"],
        ["Free", "available"],
        ["Nobody", null],
        ["Partly", null],
      ]);
      expect(items[1]).toMatchObject({ availability: { isStale: true } });
    });

    it("leaves out whoever is taken, and keeps whoever has still to be asked", async () => {
      const items = await over(PM, { leaveOut: "taken" });
      expect(items.map(({ name }) => short(name))).toEqual(["Free", "Nobody", "Partly"]);
      const words = new URLSearchParams({ search: `${TAG} Asked`, ...DAYS, leaveOut: "taken" });
      const counts = await vendors.suite.call(PM, "get", `${VENDORS}/counts?${words}`);
      expect(counts.body.data.total).toBe(3);
    });

    it("answers a reader of the vendors who may not read their days with a plain no", async () => {
      const { subject: sales } = await vendors.staff("sm", "sales");
      const words = new URLSearchParams({ search: TAG, ...DAYS });
      for (const path of [`${VENDORS}?${words}`, `${VENDORS}/counts?${words}`]) {
        expect((await vendors.suite.call(sales, "get", path)).status).toBe(403);
      }
      const [first] = await vendors.list(sales, { search: `${TAG} Asked` });
      expect(first).not.toHaveProperty("availability");
    });
  });
});
