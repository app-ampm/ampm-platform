import { describe, expect, it } from "vitest";

import { GSTIN_REFUSAL } from "../gstin";
import { INSTAGRAM_REFUSAL } from "../instagram";
import {
  VENDOR_WEBSITE_REFUSAL,
  vendorCountsQuery,
  vendorCreateRequest,
  vendorListItem,
  vendorListQuery,
  vendorProfile,
  vendorStatusChangeRequest,
  vendorUpdateRequest,
} from "./vendors";

const CATEGORY = "0192f3a0-7d3e-7b1a-9c2f-0000000000d1";
const VENDOR = "0192f3a0-7d3e-7b1a-9c2f-0000000000d2";

const SUMMARY = {
  id: VENDOR,
  name: "Monsoon Frames",
  status: "active",
  primaryCategory: { id: CATEGORY, name: "Photography" },
  otherCategories: [],
  baseCity: "Udaipur",
  serviceArea: null,
};
const LISTED = { ...SUMMARY, coverUrl: null };
const PROFILE = {
  ...SUMMARY,
  descriptionClient: null,
  website: null,
  instagramHandle: null,
  gstin: null,
  onboardedAt: null,
  updatedAt: "2026-12-23T06:00:00.000Z",
};

const faults = (request: object) => {
  const { error } = vendorUpdateRequest.safeParse(request);
  return Object.fromEntries(
    (error?.issues ?? []).map(({ path, message }) => [path.join("."), message]),
  );
};

describe("a vendor, as requests carry one (TW-61, D-328)", () => {
  it("needs a name and what the vendor does first, and fills in the rest", () => {
    expect(
      vendorCreateRequest.parse({ name: " Monsoon Frames ", primaryCategoryId: CATEGORY }),
    ).toEqual({
      name: "Monsoon Frames",
      status: "prospective",
      primaryCategoryId: CATEGORY,
      otherCategoryIds: [],
      descriptionClient: null,
      website: null,
      instagramHandle: null,
      baseCity: null,
      serviceArea: null,
      gstin: null,
    });
    expect(vendorCreateRequest.safeParse({ name: "Monsoon Frames" }).success).toBe(false);
    expect(vendorCreateRequest.safeParse({ primaryCategoryId: CATEGORY }).success).toBe(false);
  });

  it("keeps a website, an Instagram name and a GST number each in one form", () => {
    expect(
      vendorUpdateRequest.parse({
        website: "www.monsoonframes.example",
        instagramHandle: "@MonsoonFrames",
        gstin: "08 abcde1234f 1z5",
      }),
    ).toEqual({
      website: "https://www.monsoonframes.example/",
      instagramHandle: "monsoonframes",
      gstin: "08ABCDE1234F1Z5",
    });
    expect(vendorUpdateRequest.parse({ website: " ", instagramHandle: "", gstin: null })).toEqual({
      website: null,
      instagramHandle: null,
      gstin: null,
    });
  });

  it("says what to type instead of each it can't keep", () => {
    const address = "http://monsoonframes.example";
    expect(faults({ website: address, instagramHandle: "two words", gstin: "08ABC" })).toEqual({
      website: VENDOR_WEBSITE_REFUSAL,
      instagramHandle: INSTAGRAM_REFUSAL,
      gstin: GSTIN_REFUSAL,
    });
  });

  it("refuses an empty change, a status there is none of, and what belongs on another route", () => {
    expect(vendorUpdateRequest.safeParse({}).success).toBe(false);
    expect(vendorUpdateRequest.safeParse({ status: "archived" }).success).toBe(false);
    for (const field of ["phone", "contactName", "internalNotes", "internalRating"]) {
      expect(vendorUpdateRequest.safeParse({ [field]: null }).success, field).toBe(false);
    }
  });
});

describe("one status for many vendors (AC-23.3)", () => {
  const ids = (count: number) =>
    Array.from({ length: count }, (_, at) => VENDOR.slice(0, -4) + String(at).padStart(4, "0"));

  it("takes up to 200 of them, each once", () => {
    const allows = (vendorIds: readonly string[]) =>
      vendorStatusChangeRequest.safeParse({ vendorIds, status: "inactive" }).success;
    expect(allows(ids(200))).toBe(true);
    expect(allows(ids(201))).toBe(false);
    expect(allows([])).toBe(false);
    expect(allows([VENDOR, VENDOR])).toBe(false);
  });
});

describe("a vendor, as answers carry one (AC-08.5)", () => {
  it.each([
    ["contact", { phone: "+919876543210" }],
    ["rating", { internalRating: 4 }],
    ["notes", { internalNotes: "Late twice" }],
    ["bank details", { bankDetailsDocumentId: VENDOR }],
  ])("has no room for the %s beside the profile", (_, extra) => {
    expect(vendorProfile.safeParse(PROFILE).success).toBe(true);
    expect(vendorProfile.safeParse({ ...PROFILE, ...extra }).success).toBe(false);
  });

  it("is listed for each reader with the parts they read, and keeps those", () => {
    const availability = {
      status: "booked",
      verifiedAt: "2026-12-20T06:00:00.000Z",
      isStale: false,
    };
    const models = [
      LISTED,
      { ...LISTED, internalRating: 4 },
      { ...LISTED, availability },
      { ...LISTED, internalRating: null, availability: null },
    ];
    for (const item of models) expect(vendorListItem.parse(item)).toEqual(item);
    expect(vendorListItem.safeParse({ ...LISTED, internalNotes: "Late twice" }).success).toBe(
      false,
    );
  });
});

describe("the vendor list's questions (TW-60)", () => {
  const refusal = (query: object) => {
    const [issue] = vendorListQuery.safeParse(query).error?.issues ?? [];
    return issue ? `${issue.path.join(".")}: ${issue.message}` : null;
  };

  it("asks about a first and a last day together, 31 days at most", () => {
    expect(refusal({ from: "2027-11-20", to: "2027-11-22", leaveOut: "taken" })).toBeNull();
    expect(refusal({ from: "2027-11-20", to: "2027-11-20" })).toBeNull();
    expect(refusal({ from: "2027-10-01", to: "2027-10-31" })).toBeNull();
    expect(refusal({ from: "2027-10-01", to: "2027-11-01" })).toBe("to: Ask about 31 days at most");
    expect(refusal({ from: "2027-11-20" })).toBe("to: Give the last day too");
    expect(refusal({ to: "2027-11-20" })).toBe("from: Give the first day too");
    expect(refusal({ from: "2027-11-22", to: "2027-11-20" })).toBe(
      "to: The last day cannot come before the first",
    );
    expect(refusal({ leaveOut: "taken" })).toBe("leaveOut: Say which days");
  });

  it("holds the counts to the same questions", () => {
    expect(vendorCountsQuery.safeParse({ from: "2027-11-20" }).success).toBe(false);
    expect(vendorCountsQuery.parse({ search: " udaipur " })).toEqual({ search: "udaipur" });
  });
});
