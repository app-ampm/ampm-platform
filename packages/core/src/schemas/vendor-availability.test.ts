import { describe, expect, it } from "vitest";

import {
  VENDOR_DAYS_REFUSAL,
  vendorAvailabilityCreateRequest,
  vendorAvailabilityPolicy,
  vendorAvailabilityUpdateRequest,
} from "./vendor-availability";
import { vendorCategoryCreateRequest, vendorCategoryUpdateRequest } from "./vendor-categories";

const DAYS = { dateFrom: "2027-11-20", dateTo: "2027-11-22", status: "booked" };

describe("a vendor's days, as requests carry them (GP-21, D-328)", () => {
  it("needs the days and what was said of them, and keeps blank words as nothing", () => {
    expect(vendorAvailabilityCreateRequest.parse(DAYS)).toEqual({
      ...DAYS,
      source: null,
      note: null,
    });
    expect(vendorAvailabilityUpdateRequest.parse({ note: " " })).toEqual({ note: null });
    expect(vendorAvailabilityUpdateRequest.safeParse({}).success).toBe(false);
  });

  it("refuses a last day before the first, on the last day's own field", () => {
    const { error } = vendorAvailabilityCreateRequest.safeParse({ ...DAYS, dateTo: "2027-11-19" });
    expect(error?.issues[0]).toMatchObject({ path: ["dateTo"], message: VENDOR_DAYS_REFUSAL });
  });

  it("never takes who asked or when: the system writes both", () => {
    const said = { ...DAYS, verifiedAt: "2026-12-23T06:00:00.000Z" };
    expect(vendorAvailabilityCreateRequest.safeParse(said).success).toBe(false);
  });

  it("counts on a vendor's word for thirty days until AMPM says otherwise", () => {
    expect(vendorAvailabilityPolicy.parse({})).toEqual({ maxAgeDays: 30 });
    expect(vendorAvailabilityPolicy.safeParse({ maxAgeDays: 0 }).success).toBe(false);
  });
});

describe("a vendor category, as requests carry one", () => {
  it("needs a name a key can be made of", () => {
    expect(vendorCategoryCreateRequest.parse({ name: " Sound and light " })).toEqual({
      name: "Sound and light",
    });
    expect(vendorCategoryCreateRequest.safeParse({ name: "—–" }).success).toBe(false);
  });

  it("never changes a key, and refuses an empty change", () => {
    expect(vendorCategoryUpdateRequest.safeParse({ key: "decor" }).success).toBe(false);
    expect(vendorCategoryUpdateRequest.safeParse({}).success).toBe(false);
  });
});
