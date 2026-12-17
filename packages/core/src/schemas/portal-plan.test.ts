import { describe, expect, it } from "vitest";

import { portalPaymentList, portalPlan } from "./portal-plan";

const ID = "0190f3a0-0000-7000-8000-000000000001";
const TERM = {
  id: ID,
  planName: "Discovery",
  status: "expiring",
  startsAt: "2026-01-01T00:00:00.000Z",
  endsAt: "2026-12-31T00:00:00.000Z",
};

describe("portalPlan", () => {
  it("carries the current term and a waiting renewal, and nothing internal", () => {
    expect(portalPlan.safeParse({ current: TERM, next: null, renewable: true }).success).toBe(true);
    expect(portalPlan.safeParse({ current: null, next: null, renewable: false }).success).toBe(
      true,
    );
    const leaky = {
      current: { ...TERM, suspendReason: "Cheque bounced" },
      next: null,
      renewable: false,
    };
    expect(portalPlan.safeParse(leaky).success).toBe(false);
  });
});

describe("portalPaymentList", () => {
  it("lists receipts without a finance field", () => {
    const receipt = {
      id: ID,
      amount: { minor: 2_500_000, currency: "INR" },
      purpose: "subscription",
      method: "gateway",
      status: "succeeded",
      paidAt: "2026-01-01T00:00:00.000Z",
      createdAt: "2026-01-01T00:00:00.000Z",
    };
    expect(portalPaymentList.safeParse({ items: [receipt] }).success).toBe(true);
    const leaky = { items: [{ ...receipt, providerRef: "pay_1" }] };
    expect(portalPaymentList.safeParse(leaky).success).toBe(false);
  });
});
