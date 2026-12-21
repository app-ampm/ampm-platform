import { Prisma } from "../../../generated/prisma/client.js";
import { describe, expect, it } from "vitest";

import { toPortalPlan, toReceiptView } from "./portal-plan.view.js";
import type { TermRow } from "./subscription-terms.repository.js";

const NOW = new Date("2026-12-20T00:00:00.000Z");
const day = (n: number) => new Date(NOW.getTime() + n * 86_400_000);

function term(id: string, status: TermRow["status"], from: number, to: number): TermRow {
  return { id, status, startsAt: day(from), endsAt: day(to), plan: { name: "Discovery" } };
}

describe("toPortalPlan", () => {
  it("offers Renew on an ending term with nothing waiting", () => {
    const plan = toPortalPlan([term("a", "expiring", -360, 5)], NOW);
    expect(plan).toMatchObject({ current: { id: "a", status: "expiring" }, next: null });
    expect(plan.renewable).toBe(true);
  });

  it("shows a paid renewal as next and offers no second Renew", () => {
    const plan = toPortalPlan([term("b", "active", 5, 370), term("a", "expiring", -360, 5)], NOW);
    expect(plan.current?.id).toBe("a");
    expect(plan.next?.id).toBe("b");
    expect(plan.renewable).toBe(false);
  });

  it("reads a term past its end as expired before the sweep has, and offers Renew", () => {
    expect(toPortalPlan([term("a", "active", -365, 0)], NOW)).toMatchObject({
      current: { id: "a", status: "expired" },
      renewable: true,
    });
  });

  it("falls back to the last ended term, and a paused plan offers no Renew", () => {
    expect(toPortalPlan([term("a", "expired", -400, -35)], NOW)).toMatchObject({
      current: { id: "a", status: "expired" },
      renewable: true,
    });
    expect(toPortalPlan([term("a", "suspended", -30, 300)], NOW).renewable).toBe(false);
    expect(toPortalPlan([], NOW)).toEqual({ current: null, next: null, renewable: false });
  });
});

describe("toReceiptView", () => {
  it("turns the rupee column into client paise", () => {
    const view = toReceiptView({
      id: "p",
      amount: new Prisma.Decimal("25000.00"),
      purpose: "subscription",
      method: "gateway",
      status: "succeeded",
      paidAt: NOW,
      createdAt: NOW,
    });
    expect(view.amount).toMatchObject({ minor: 2_500_000, currency: "INR" });
    expect(view.paidAt).toBe(NOW.toISOString());
  });
});
