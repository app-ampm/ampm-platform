import { planPublicViewFixture, subscriptionViewFixture } from "./accounts.test-utils";
import {
  accountDay,
  accountFactsLine,
  accountRowSummary,
  accountStatusLabel,
  accountStatusTone,
  activationSourceLabel,
  paymentMethodLabel,
  planLine,
  planStanding,
  subscriptionStatusLabel,
  subscriptionStatusTone,
} from "./accounts.format";

describe("accounts.format", () => {
  it("labels and tones account and subscription status", () => {
    expect(accountStatusLabel("prospect")).toBe("Prospect");
    expect(accountStatusTone("active")).toBe("success");
    expect(accountStatusTone("suspended")).toBe("warning");
    expect(subscriptionStatusLabel("pending_payment")).toBe("Not paid yet");
    expect(subscriptionStatusTone("active")).toBe("success");
    expect(subscriptionStatusTone("pending_payment")).toBe("warning");
  });

  it("labels the manual payment methods", () => {
    expect(paymentMethodLabel("bank_transfer")).toBe("Bank transfer");
    expect(paymentMethodLabel("upi")).toBe("UPI");
    expect(paymentMethodLabel("cheque")).toBe("Cheque");
  });

  it("says how a plan was paid", () => {
    expect(activationSourceLabel("gateway_webhook")).toBe("Paid online");
    expect(activationSourceLabel("manual")).toBe("Recorded by the team");
    expect(activationSourceLabel(null)).toBe("Not activated yet");
  });

  it("says in one line what a plan costs, since when and how it was paid", () => {
    const plan = planPublicViewFixture();
    const paid = subscriptionViewFixture({
      status: "active",
      startsAt: "2026-12-09T09:00:00Z",
      endsAt: "2027-01-08T09:00:00Z",
      activationSource: "gateway_webhook",
    });
    expect(planLine(paid, plan)).toBe("₹25,000, from 9 December 2026, paid online");
    // Without the plans there is no price to say, and none is made up.
    expect(planLine(paid, undefined)).toBe("From 9 December 2026, paid online");
    expect(planLine({ ...paid, activationSource: null }, plan)).toBe(
      "₹25,000, from 9 December 2026",
    );
    const unpaid = subscriptionViewFixture({ createdAt: "2026-12-08T09:00:00Z" });
    expect(planLine(unpaid, plan)).toBe("₹25,000, ordered 8 December 2026");
  });

  it("says when a plan ends, in gold only once it ends soon, else where it stands", () => {
    const now = new Date("2026-12-31T09:00:00Z");
    const endsAt = "2027-01-08T09:00:00Z";
    expect(planStanding({ status: "active", endsAt }, now)).toEqual({
      label: "Ends 8 January",
      tone: "info",
    });
    expect(planStanding({ status: "expiring", endsAt }, now)).toEqual({
      label: "Ends 8 January",
      tone: "danger",
    });
    expect(planStanding({ status: "pending_payment", endsAt: null }, now)).toEqual({
      label: "Not paid yet",
      tone: "danger",
    });
    expect(planStanding({ status: "expired", endsAt }, now).label).toBe("Ended");
    expect(planStanding({ status: "suspended", endsAt }, now).label).toBe("Paused");
  });

  it("formats a day and the screen-reader row summary", () => {
    expect(accountDay("2026-11-01T09:00:00Z")).toMatch(/^\d+ November 2026$/);
    expect(accountRowSummary("Taj", "active")).toBe("Taj, active");
  });

  it("says who they are and since when, skipping a couple not yet named", () => {
    const createdAt = "2026-11-01T09:00:00Z";
    const name = "Sharma family";
    expect(
      accountFactsLine({ isDemo: false, name, coupleNames: "Priya & Arjun", createdAt }),
    ).toMatch(/^Priya & Arjun, client since \d+ November 2026$/);
    expect(accountFactsLine({ isDemo: true, name, coupleNames: null, createdAt })).toMatch(
      /^Demo since \d+ November 2026$/,
    );
  });

  it("does not repeat the couple when the client is already named after them", () => {
    const account = { isDemo: false, name: "Priya & Arjun", coupleNames: "Priya & Arjun" };
    expect(accountFactsLine({ ...account, createdAt: "2026-11-01T09:00:00Z" })).toMatch(
      /^Client since \d+ November 2026$/,
    );
  });
});
