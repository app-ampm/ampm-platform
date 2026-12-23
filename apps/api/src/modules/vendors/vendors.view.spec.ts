import { vendorListItem, vendorProfile } from "@ampm/core";
import { describe, expect, it } from "vitest";

import { toVendorListItem, toVendorProfile } from "./vendors.view.js";

const ID = "0192f3a0-7d3e-7b1a-9c2f-0000000000e1";
const CATEGORY = { id: "0192f3a0-7d3e-7b1a-9c2f-0000000000e2", name: "Photography" };
const SUMMARY = {
  id: ID,
  name: "Monsoon Frames",
  status: "active" as const,
  primaryCategory: CATEGORY,
  otherCategories: [{ category: CATEGORY }],
  baseCity: "Udaipur",
  serviceArea: null,
};
const ROW = { ...SUMMARY, internalRating: 4 };
const ANSWER = {
  status: "booked" as const,
  verifiedAt: "2026-12-20T06:00:00.000Z",
  isStale: false,
};

describe("a vendor in the list, for each reader (AC-08.5)", () => {
  it.each([
    ["the rating to its readers alone", { rating: true }, undefined, ["internalRating"]],
    ["neither to everybody else", { rating: false }, undefined, []],
    ["the days when somebody asked", { rating: false }, ANSWER, ["availability"]],
    ["both to a reader of both", { rating: true }, null, ["availability", "internalRating"]],
  ])("gives %s", (_, audience, answer, extra) => {
    const item = toVendorListItem(ROW, audience, "/media/blob?key=1", answer);
    expect(vendorListItem.parse(item)).toEqual(item);
    const parts = Object.keys(item).filter((key) => !(key in SUMMARY));
    expect(parts.sort()).toEqual([...extra, "coverUrl"].sort());
  });

  it("says nobody has asked a vendor yet, rather than leaving it out", () => {
    expect(toVendorListItem(ROW, { rating: false }, null, null)).toHaveProperty(
      "availability",
      null,
    );
  });
});

describe("a vendor's profile", () => {
  it("has nothing a restricted column holds, even off a row that has them all", () => {
    const row = {
      ...ROW,
      descriptionClient: "Three days of film",
      website: null,
      instagramHandle: null,
      gstin: null,
      onboardedAt: null,
      updatedAt: new Date("2026-12-23T06:00:00.000Z"),
      phone: "+919876543210",
      internalNotes: "Late twice",
      bankDetailsDocumentId: ID,
    };
    const view = toVendorProfile(row);
    expect(vendorProfile.parse(view)).toEqual(view);
    for (const key of ["phone", "internalNotes", "internalRating", "bankDetailsDocumentId"]) {
      expect(view).not.toHaveProperty(key);
    }
  });
});
