import { describe, expect, it } from "vitest";

import { besides, vendorChange } from "./vendor-changes.js";
import type { VendorProfileRow } from "./vendors.repository.js";

const NOW = new Date("2026-12-23T06:00:00.000Z");
const EARLIER = new Date("2026-05-02T06:00:00.000Z");
const PHOTO = { id: "photo", name: "Photography" };
const FILM = { id: "film", name: "Videography" };

const ROW: VendorProfileRow = {
  id: "v",
  name: "Monsoon Frames",
  status: "prospective",
  primaryCategory: PHOTO,
  otherCategories: [{ category: FILM }],
  baseCity: "Udaipur",
  serviceArea: null,
  descriptionClient: null,
  website: null,
  instagramHandle: null,
  gstin: null,
  onboardedAt: null,
  updatedAt: EARLIER,
};

describe("besides", () => {
  it("names each other category once, and never the first", () => {
    expect(besides("photo", ["film", "photo", "film", "decor"])).toEqual(["film", "decor"]);
  });
});

describe("vendorChange", () => {
  it("is nothing when the request says what is already so", () => {
    expect(vendorChange(ROW, { name: "Monsoon Frames" }, NOW)).toBeNull();
    expect(vendorChange(ROW, { otherCategoryIds: ["film", "photo"] }, NOW)).toBeNull();
  });

  it("writes only what changes, and says what it was", () => {
    const change = vendorChange(ROW, { name: "Monsoon Frames", baseCity: "Jaipur" }, NOW);
    expect(change).toMatchObject({
      patch: { baseCity: "Jaipur" },
      otherCategoryIds: null,
      images: { before: { baseCity: "Udaipur" }, after: { baseCity: "Jaipur" } },
      next: { name: "Monsoon Frames", baseCity: "Jaipur", otherCategoryIds: ["film"] },
    });
  });

  it("takes a new first category off the others", () => {
    const change = vendorChange(ROW, { primaryCategoryId: "film" }, NOW);
    expect(change?.patch).toEqual({ primaryCategoryId: "film" });
    expect(change?.otherCategoryIds).toEqual([]);
    expect(change?.images.before).toEqual({
      primaryCategoryId: "photo",
      otherCategoryIds: ["film"],
    });
  });

  it.each(["active", "preferred"] as const)("takes the vendor on when it turns %s", (status) => {
    expect(vendorChange(ROW, { status }, NOW)?.patch).toEqual({ status, onboardedAt: NOW });
  });

  it("takes nobody on for being set aside, and never twice", () => {
    expect(vendorChange(ROW, { status: "blacklisted" }, NOW)?.patch).toEqual({
      status: "blacklisted",
    });
    const known: VendorProfileRow = { ...ROW, status: "inactive", onboardedAt: EARLIER };
    expect(vendorChange(known, { status: "active" }, NOW)?.patch).toEqual({ status: "active" });
  });
});
