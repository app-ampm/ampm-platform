import { describe, expect, it } from "vitest";

import {
  vendorClientView,
  vendorMediaCreateRequest,
  vendorMediaItem,
  vendorMediaUpdateRequest,
} from "./vendor-portfolio";

const ID = "0192f3a0-7d3e-7b1a-9c2f-0000000000f1";
const FAMILY = {
  id: ID,
  name: "Monsoon Frames",
  categories: ["Photography", "Videography"],
  baseCity: "Udaipur",
  serviceArea: "All of Rajasthan",
  description: "Two photographers and a film crew.",
  gallery: [],
  videos: [],
};

describe("a vendor, as a family is shown it (AC-08.5, D-329)", () => {
  it.each([
    ["contact", { phone: "+919876543210" }],
    ["website, which leads to the contact", { website: "https://monsoonframes.example/" }],
    ["rating", { internalRating: 4 }],
    ["notes", { internalNotes: "Late twice" }],
    ["standing with AMPM", { status: "preferred" }],
    ["GST number", { gstin: "08ABCDE1234F1Z5" }],
  ])("has no room for the %s", (_, extra) => {
    expect(vendorClientView.parse(FAMILY)).toEqual(FAMILY);
    expect(vendorClientView.safeParse({ ...FAMILY, ...extra }).success).toBe(false);
  });
});

describe("a picture of a vendor's work (D-329)", () => {
  const picture = { kind: "image", mimeType: "image/jpeg", sizeBytes: 1024 };

  it("starts as the team's alone, its rights still to ask for", () => {
    expect(vendorMediaCreateRequest.parse(picture)).toEqual({
      ...picture,
      visibility: "internal",
      rightsStatus: "consent_required",
    });
  });

  it("is never for everyone, and never says whose it is", () => {
    const allows = (extra: object) =>
      vendorMediaCreateRequest.safeParse({ ...picture, ...extra }).success;
    expect(allows({ visibility: "client" })).toBe(true);
    expect(allows({ visibility: "public" })).toBe(false);
    expect(allows({ ownerId: ID })).toBe(false);
    expect(vendorMediaUpdateRequest.safeParse({ visibility: "public" }).success).toBe(false);
    expect(vendorMediaUpdateRequest.safeParse({}).success).toBe(false);
  });

  it("answers without a key to its file", () => {
    const item = {
      id: ID,
      kind: "image",
      caption: null,
      scanStatus: "clean",
      visibility: "client",
      rightsStatus: "owned",
      thumbnailUrl: "/media/blob?key=1&sig=2",
      createdAt: "2026-12-23T06:00:00.000Z",
    };
    expect(vendorMediaItem.parse(item)).toEqual(item);
    expect(vendorMediaItem.safeParse({ ...item, storageKey: "vendor/1/2" }).success).toBe(false);
  });
});
