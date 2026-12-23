import type { VendorCategoryList, VendorCounts } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { auditsOf, faultsOf, NOBODY } from "./functions-suite.js";
import { CATEGORIES, PM, SA, startVendors, VENDORS, type VendorsSuite } from "./vendors-suite.js";

/**
 * AMPM's vendors (TW-60, TW-61, phase 2 slice 4a, D-328): the Vendor Coordinator adds them, says what they do and
 * where AMPM stands with them, and the team finds them again by name, by what they do and by city.
 */
describe("Vendors (e2e)", () => {
  let vendors: VendorsSuite;
  const names = (items: readonly { readonly name: string }[]) =>
    items.map(({ name }) => name.replace("E2E-Vendors ", ""));

  beforeAll(async () => {
    vendors = await startVendors("E2E-Vendors");
  });

  afterAll(async () => {
    await vendors.suite.close();
  });

  describe("one vendor", () => {
    it("starts as one AMPM has not worked with, and is taken on the day it becomes active", async () => {
      const film = vendors.category("videography");
      const made = await vendors.add("Monsoon Frames", {
        otherCategoryIds: [film, film, vendors.category("photography")],
        baseCity: "Udaipur",
        website: "www.monsoonframes.example",
        instagramHandle: "@MonsoonFrames",
        gstin: "08abcde1234f1z5",
      });
      expect(made).toMatchObject({
        status: "prospective",
        primaryCategory: { name: "Photography" },
        otherCategories: [{ id: film, name: "Videography" }],
        website: "https://www.monsoonframes.example/",
        instagramHandle: "monsoonframes",
        gstin: "08ABCDE1234F1Z5",
        onboardedAt: null,
      });

      const taken = await vendors.at(vendors.vc, "patch", made.id, "", { status: "active" });
      const { onboardedAt } = taken.body.data;
      expect(onboardedAt).toEqual(expect.any(String));
      await vendors.at(vendors.vc, "patch", made.id, "", { status: "inactive" });
      const again = await vendors.at(SA, "patch", made.id, "", { status: "preferred" });
      expect(again.body.data).toMatchObject({ status: "preferred", onboardedAt });
    });

    it("keeps what else it does apart from what it does first", async () => {
      const [photo, film, decor] = ["photography", "videography", "decor"].map(vendors.category);
      const { id } = await vendors.add("Second Reel", { otherCategoryIds: [film!, decor!] });
      const moved = await vendors.at(vendors.vc, "patch", id, "", { primaryCategoryId: film });
      expect(moved.body.data).toMatchObject({
        primaryCategory: { id: film },
        otherCategories: [{ id: decor }],
      });
      const written = await vendors.at(vendors.vc, "patch", id, "", { otherCategoryIds: [photo] });
      expect(written.body.data.otherCategories).toEqual([{ id: photo, name: "Photography" }]);

      const audits = await auditsOf(vendors.suite, id);
      expect(audits.map(({ action }) => action)).toEqual(["create", "update", "update"]);
      expect(audits[2]).toMatchObject({
        beforeJson: { otherCategoryIds: [decor] },
        afterJson: { otherCategoryIds: [photo] },
      });
    });

    it("is one of its name in its city, however either is written", async () => {
      await vendors.add("Marigold House", { baseCity: "Jaipur" });
      const same = {
        name: vendors.named("MARIGOLD house"),
        baseCity: "jaipur",
        primaryCategoryId: vendors.category("decor"),
      };
      const refused = await vendors.suite.call(vendors.vc, "post", VENDORS, same);
      expect(refused.status).toBe(409);

      const { id } = await vendors.add("Marigold House", { baseCity: "Udaipur" });
      const moved = await vendors.at(vendors.vc, "patch", id, "", { baseCity: "Jaipur" });
      expect(moved.status).toBe(409);
      const recased = await vendors.at(vendors.vc, "patch", id, "", { baseCity: "UDAIPUR" });
      expect(recased.status).toBe(200);
    });

    it("gives the same refusal to one of two people adding it at the same moment", async () => {
      const vendor = {
        name: vendors.named("Twice at once"),
        primaryCategoryId: vendors.category("artists"),
      };
      const send = () => vendors.suite.call(vendors.vc, "post", VENDORS, vendor);
      const answers = await Promise.all([send(), send(), send()]);
      expect(answers.map(({ status }) => status).sort()).toEqual([201, 409, 409]);
    });

    it("comes off the list, and its name is free again", async () => {
      const { id } = await vendors.add("Gone Tomorrow");
      const removed = await vendors.at(vendors.vc, "delete", id);
      expect(removed.body.data).toEqual({ id });
      for (const [method, path, body] of [
        ["get", "", undefined],
        ["patch", "", { name: "Back" }],
        ["get", "/contact", undefined],
        ["get", "/notes", undefined],
        ["get", "/availability", undefined],
        ["delete", "", undefined],
      ] as const) {
        const { status } = await vendors.at(vendors.vc, method, id, path, body);
        expect(status, `${method} ${path}`).toBe(404);
      }
      await vendors.add("Gone Tomorrow");
      const kept = await vendors.suite.prisma.vendor.findUnique({ where: { id } });
      expect(kept?.deletedAt).not.toBeNull();
    });

    it("answers 404 for one there is none of", async () => {
      expect((await vendors.at(vendors.vc, "get", NOBODY)).status).toBe(404);
      expect((await vendors.at(vendors.vc, "patch", NOBODY, "", { name: "X" })).status).toBe(404);
    });
  });

  describe("the list", () => {
    it("finds vendors by name or city, by what they do first or besides, and by status", async () => {
      const decor = vendors.category("decor");
      await vendors.add("List Aravalli", { baseCity: "Kumbhalgarh", primaryCategoryId: decor });
      await vendors.add("List Banyan", { otherCategoryIds: [decor], status: "active" });
      await vendors.add("List Cedar", { status: "blacklisted" });
      const find = async (query: Record<string, string>) =>
        names(await vendors.list(PM, { search: "E2E-Vendors List", ...query }));

      expect(await find({})).toEqual(["List Aravalli", "List Banyan", "List Cedar"]);
      expect(await find({ search: "kumbhal" })).toEqual(["List Aravalli"]);
      expect(await find({ categoryId: decor })).toEqual(["List Aravalli", "List Banyan"]);
      expect(await find({ status: "blacklisted" })).toEqual(["List Cedar"]);
      expect(await find({ categoryId: decor, status: "active" })).toEqual(["List Banyan"]);
    });

    it("counts what the same filters leave in each category, one in two counting in both", async () => {
      const counted = async (query: Record<string, string>) => {
        const words = new URLSearchParams({ search: "E2E-Vendors List", ...query });
        const res = await vendors.suite.call(PM, "get", `${VENDORS}/counts?${words}`);
        const { total, categories } = res.body.data as VendorCounts;
        const of = (key: string) =>
          categories.find(({ categoryId }) => categoryId === vendors.category(key))?.count ?? 0;
        return { total, decor: of("decor"), photography: of("photography"), other: of("other") };
      };
      expect(await counted({})).toEqual({ total: 3, decor: 2, photography: 2, other: 0 });
      expect(await counted({ status: "active" })).toEqual({
        total: 1,
        decor: 1,
        photography: 1,
        other: 0,
      });
    });

    it("goes page by page, by name", async () => {
      const words = new URLSearchParams({ search: "E2E-Vendors List", limit: "2" });
      const first = await vendors.suite.call(PM, "get", `${VENDORS}?${words}`);
      const { items, nextCursor } = first.body.data;
      expect(names(items)).toEqual(["List Aravalli", "List Banyan"]);
      const next = await vendors.suite.call(PM, "get", `${VENDORS}?${words}&cursor=${nextCursor}`);
      expect(names(next.body.data.items)).toEqual(["List Cedar"]);
      expect(next.body.data.nextCursor).toBeNull();
    });
  });

  describe("what vendors do", () => {
    const listed = async () => {
      const res = await vendors.suite.call(PM, "get", CATEGORIES);
      return (res.body.data as VendorCategoryList).items;
    };

    it("starts with the ten AMPM works with, in their order", async () => {
      const planted = (await listed()).filter(({ name }) => !name.startsWith("E2E-Vendors"));
      expect(planted.map(({ key }) => key)).toEqual([
        "decor",
        "photography",
        "videography",
        "sound_light",
        "artists",
        "catering",
        "tents_props",
        "sfx",
        "transport",
        "other",
      ]);
    });

    it("takes a new one last, and refuses the same name twice", async () => {
      const name = vendors.named("Mehendi artists");
      const made = await vendors.suite.call(vendors.vc, "post", CATEGORIES, { name });
      expect(made.status).toBe(201);
      expect((await listed()).at(-1)).toEqual(made.body.data);
      const twice = await vendors.suite.call(vendors.vc, "post", CATEGORIES, { name });
      expect(twice.status).toBe(409);
      const renamed = await vendors.suite.call(
        vendors.vc,
        "patch",
        `${CATEGORIES}/${made.body.data.id}`,
        { name: vendors.named("Henna") },
      );
      expect(renamed.body.data).toEqual({ ...made.body.data, name: vendors.named("Henna") });
    });

    it("keeps a retired one on whoever has it, and gives it to nobody else", async () => {
      const name = vendors.named("Fireworks");
      const { body } = await vendors.suite.call(vendors.vc, "post", CATEGORIES, { name });
      const { id: fireworks } = body.data;
      const { id } = await vendors.add("Has Fireworks", { primaryCategoryId: fireworks });
      const { id: other } = await vendors.add("Wants Fireworks");
      const retire = { isActive: false };
      await vendors.suite.call(vendors.vc, "patch", `${CATEGORIES}/${fireworks}`, retire);

      const kept = await vendors.at(vendors.vc, "patch", id, "", { serviceArea: "Rajasthan" });
      expect(kept.body.data).toMatchObject({ primaryCategory: { id: fireworks } });
      const first = await vendors.at(vendors.vc, "patch", other, "", {
        primaryCategoryId: fireworks,
      });
      expect(faultsOf(first)).toEqual({ primaryCategoryId: "Choose a category that is in use" });
      const besides = await vendors.at(vendors.vc, "patch", other, "", {
        otherCategoryIds: [NOBODY],
      });
      expect(faultsOf(besides)).toEqual({ otherCategoryIds: "Choose a category that is in use" });
    });
  });
});
