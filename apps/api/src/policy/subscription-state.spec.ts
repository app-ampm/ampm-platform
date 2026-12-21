import { describe, expect, it } from "vitest";

import {
  effectiveSubscription,
  nextTermEnd,
  statusAt,
  type SubscriptionTerm,
} from "./subscription-state.js";

const NOW = new Date("2026-12-21T10:00:00.000Z");
const at = (minutes: number) => new Date(NOW.getTime() + minutes * 60_000);
const term = (status: SubscriptionTerm["status"], endsAt: Date | null): SubscriptionTerm => ({
  status,
  endsAt,
});

describe("an account's subscriptions (D-275)", () => {
  it("closes a plan at its end, before the hourly sweep has written it", () => {
    expect(effectiveSubscription([term("expiring", at(1))], NOW)).toBe("active");
    expect(effectiveSubscription([term("expiring", at(0))], NOW)).toBe("expired");
    expect(statusAt(term("active", at(-5)), NOW)).toBe("expired");
  });

  it("keeps the hotels open for a client who has renewed", () => {
    const renewed = [term("expiring", at(-5)), term("active", at(500_000))];
    expect(effectiveSubscription(renewed, NOW)).toBe("active");
  });

  it("leaves a plan with no end, a paused one and an unpaid one as they are", () => {
    expect(effectiveSubscription([term("active", null)], NOW)).toBe("active");
    expect(effectiveSubscription([term("suspended", at(-5))], NOW)).toBe("suspended");
    expect(effectiveSubscription([term("pending_payment", null)], NOW)).toBe("none");
    expect(effectiveSubscription([], NOW)).toBe("none");
  });

  it("names the soonest end still ahead of a running term", () => {
    const terms = [term("active", at(900)), term("expiring", at(3)), term("suspended", at(1))];
    expect(nextTermEnd(terms, NOW)).toEqual(at(3));
    expect(nextTermEnd([term("active", null), term("expired", at(-9))], NOW)).toBeNull();
  });
});
