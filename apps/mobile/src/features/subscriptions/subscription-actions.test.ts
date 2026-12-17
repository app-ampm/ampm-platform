import type { SubscriptionStatus } from "@ampm/core";

import { subscriptionViewFixture } from "@/features/accounts/accounts.test-utils";

import { subscriptionActions } from "./subscription-actions";

type Role = "SA" | "SM" | "FA" | "HT";
const staff = (role: Role) => ({ type: "staff" as const, roles: [role] });
const on = (status: SubscriptionStatus) =>
  subscriptionViewFixture({ status, endsAt: "2027-06-01T00:00:00.000Z" });

describe("subscriptionActions (D-214, D-216)", () => {
  it("lets Finance pause an active plan and resume a paused one, but not cancel or extend", () => {
    expect(subscriptionActions(staff("FA"), on("active"))).toMatchObject({
      canSuspend: true,
      canResume: false,
      canCancel: false,
      canExtend: false,
    });
    expect(subscriptionActions(staff("FA"), on("suspended")).canResume).toBe(true);
  });

  it("lets Sales cancel but not pause or extend, and record a payment on an unpaid order", () => {
    expect(subscriptionActions(staff("SM"), on("active"))).toMatchObject({
      canSuspend: false,
      canCancel: true,
      canExtend: false,
    });
    expect(subscriptionActions(staff("SM"), on("pending_payment")).canRecordPayment).toBe(true);
  });

  it("lets the Super Admin extend a running term only, and offers nothing on a cancelled plan", () => {
    expect(subscriptionActions(staff("SA"), on("expiring")).canExtend).toBe(true);
    expect(subscriptionActions(staff("SA"), on("pending_payment")).canExtend).toBe(false);
    expect(Object.values(subscriptionActions(staff("SA"), on("cancelled")))).not.toContain(true);
  });

  it("offers the Hotel team, and a reader not yet known, nothing", () => {
    expect(Object.values(subscriptionActions(staff("HT"), on("active")))).not.toContain(true);
    expect(Object.values(subscriptionActions(null, on("active")))).not.toContain(true);
  });
});
