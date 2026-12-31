import type { PlanPublicView } from "@ampm/core";

/** Hotel discovery as `GET /crm/plans` answers it, with the seed's price. */
export const DISCOVERY_PLAN: PlanPublicView = {
  id: "01a1b268-cb1c-71e3-8582-38b042d8fc3f",
  planKey: "discovery",
  name: "Hotel Discovery",
  planType: "hotel_discovery",
  billingType: "one_time",
  price: { minor: 5_000_000, currency: "INR" },
  termDays: 30,
  trialDays: null,
  termsVersion: "2026-11",
  modules: [{ moduleKey: "hotel_discovery", accessLevel: "full" }],
};
