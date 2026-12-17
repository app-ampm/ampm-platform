import { describe, expect, it } from "vitest";

import { planCreateRequest, planPublishGaps, planUpdateRequest } from "./plan-admin";

const PLAN = {
  planKey: "discovery_plus",
  name: "Discovery Plus",
  planType: "hotel_discovery",
  billingType: "one_time",
  price: { minor: 7_500_000, currency: "INR" },
  termDays: 365,
  trialDays: null,
  isDemo: false,
  termsVersion: "2027-01",
  modules: [{ moduleKey: "hotel_discovery", accessLevel: "full" }],
};

describe("planCreateRequest", () => {
  it("takes a plan, and refuses a bad key, a negative price or a module twice", () => {
    expect(planCreateRequest.safeParse(PLAN).success).toBe(true);
    expect(planCreateRequest.safeParse({ ...PLAN, planKey: "Discovery Plus" }).success).toBe(false);
    const negative = { ...PLAN, price: { minor: -1, currency: "INR" } };
    expect(planCreateRequest.safeParse(negative).success).toBe(false);
    const twice = { ...PLAN, modules: [...PLAN.modules, ...PLAN.modules] };
    expect(planCreateRequest.safeParse(twice).success).toBe(false);
  });
});

describe("planUpdateRequest", () => {
  it("edits any field but the key", () => {
    expect(planUpdateRequest.safeParse({ name: "Discovery" }).success).toBe(true);
    expect(planUpdateRequest.safeParse({ planKey: "other" }).success).toBe(false);
  });
});

describe("planPublishGaps", () => {
  it("names what a plan lacks before it can be sold", () => {
    expect(planPublishGaps(PLAN as Parameters<typeof planPublishGaps>[0])).toEqual([]);
    expect(
      planPublishGaps({ billingType: "one_time", termDays: null, termsVersion: null, modules: [] }),
    ).toEqual([
      "Set how many days the plan runs",
      "Name the terms version clients accept",
      "Include at least one module",
    ]);
    expect(
      planPublishGaps({
        billingType: "recurring",
        termDays: null,
        termsVersion: "v1",
        modules: [{ moduleKey: "support", accessLevel: "full" }],
      }),
    ).toEqual([]);
  });
});
