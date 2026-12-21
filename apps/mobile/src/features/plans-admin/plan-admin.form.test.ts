import type { PlanAdminView } from "@ampm/core";

import {
  planDraftErrors,
  planDraftOf,
  toPlanCreate,
  toPlanUpdate,
  withModule,
} from "./plan-admin.form";

const PLAN: PlanAdminView = {
  id: "018f0000-0000-7000-8000-000000000001",
  planKey: "discovery",
  name: "Hotel Discovery",
  planType: "hotel_discovery",
  billingType: "one_time",
  price: { minor: 5_000_050, currency: "INR" },
  termDays: 30,
  trialDays: null,
  isDemo: false,
  status: "active",
  termsVersion: "2026-11",
  modules: [{ moduleKey: "hotel_discovery", accessLevel: "full" }],
  runningSubscriptions: 2,
  updatedAt: "2026-12-01T10:00:00.000Z",
};

describe("the plan form", () => {
  it("starts from the plan and sends it back unchanged", () => {
    const draft = planDraftOf(PLAN);
    expect(draft.price).toBe("50000.50");
    expect(toPlanUpdate(draft)).toEqual({
      name: "Hotel Discovery",
      planType: "hotel_discovery",
      billingType: "one_time",
      price: { minor: 5_000_050, currency: "INR" },
      termDays: 30,
      trialDays: null,
      isDemo: false,
      termsVersion: "2026-11",
      modules: PLAN.modules,
    });
  });

  it("builds a new plan only once its key, name and price are valid", () => {
    const blank = planDraftOf(null);
    expect(toPlanCreate(blank)).toBeNull();
    const draft = { ...blank, planKey: "gold", name: "Gold", price: "1,25,000" };
    expect(toPlanCreate(draft)).toMatchObject({ planKey: "gold", price: { minor: 12_500_000 } });
    expect(toPlanCreate({ ...draft, termDays: "a year" })).toBeNull();
  });

  it("names each bad field in plain words", () => {
    const draft = {
      ...planDraftOf(null),
      planKey: "Gold Plan",
      price: "lots",
      termDays: "0",
      trialDays: "7",
    };
    expect(planDraftErrors(draft)).toEqual({
      planKey: "Use small letters, numbers and _ only, and start with a letter",
      price: "Write the amount in rupees, like 75000",
      termDays: "Write a whole number, 1 or more",
    });
  });

  it("turns a module on, changes its access and turns it off", () => {
    const on = withModule([], "support", "read");
    expect(withModule(on, "support", "full")).toEqual([
      { moduleKey: "support", accessLevel: "full" },
    ]);
    expect(withModule(on, "support", null)).toEqual([]);
  });
});
