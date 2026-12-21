import { describe, expect, it, vi } from "vitest";

import type { PlanPublicView } from "@ampm/core";

import { env } from "@/env";

import {
  PLAN_PRICE_REVALIDATE_SECONDS,
  fetchActivePlans,
  planOfType,
  planPriceText,
  planTermText,
  type PlanFetch,
} from "./plan-price";

/** The catalogue as GET /crm/plans answers it (the seed's discovery plan: 50,000 rupees in paise). */
const DISCOVERY: PlanPublicView = {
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
const CATALOGUE = { data: { items: [DISCOVERY] } };

function answering(body: unknown, status = 200): PlanFetch {
  return vi.fn(async () => new Response(JSON.stringify(body), { status }));
}

describe("fetchActivePlans", () => {
  it("reads the plans on sale from the public catalogue and lets Next reuse the answer", async () => {
    const request = answering(CATALOGUE);
    await expect(fetchActivePlans(request)).resolves.toEqual([DISCOVERY]);
    expect(request).toHaveBeenCalledWith(
      `${env.NEXT_PUBLIC_API_URL}/crm/plans`,
      expect.objectContaining({ next: { revalidate: PLAN_PRICE_REVALIDATE_SECONDS } }),
    );
  });

  it("says nothing when the API refuses, answers garbage or cannot be reached", async () => {
    await expect(fetchActivePlans(answering({}, 503))).resolves.toBeNull();
    await expect(fetchActivePlans(answering({ data: { items: "no" } }))).resolves.toBeNull();
    const unreachable: PlanFetch = vi.fn(async () => {
      throw new TypeError("fetch failed");
    });
    await expect(fetchActivePlans(unreachable)).resolves.toBeNull();
  });
});

describe("planOfType", () => {
  it("finds the plan on sale of a type, and none otherwise", () => {
    expect(planOfType([DISCOVERY], "hotel_discovery")).toBe(DISCOVERY);
    expect(planOfType([DISCOVERY], "package")).toBeNull();
    expect(planOfType(null, "hotel_discovery")).toBeNull();
  });
});

describe("a plan's price in words", () => {
  it("writes the amount in rupees and thirty days as a month", () => {
    expect(planPriceText(DISCOVERY)).toBe("₹50,000");
    expect(planTermText(DISCOVERY)).toBe("for one month");
  });

  it("counts any other term in days, and says nothing of a plan without one", () => {
    expect(planTermText({ ...DISCOVERY, termDays: 90 })).toBe("for 90 days");
    expect(planTermText({ ...DISCOVERY, termDays: null })).toBeNull();
  });
});
