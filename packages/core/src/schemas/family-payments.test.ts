import { describe, expect, it } from "vitest";

import { familyMilestone } from "./family-payments";
import { paymentsListQuery } from "./payment-lists";
import { paymentRemindersPolicy } from "./payment-reminders";

const inr = (minor: number) => ({ minor, currency: "INR" as const });
const ID = "018f4b1e-7c1a-7a3b-8a55-0f1d2c3b4a59";

const MILESTONE = {
  id: ID,
  position: 3,
  of: 5,
  name: "Third payment",
  amount: inr(1000),
  dueDate: "2027-01-15",
  status: "invoiced",
  received: inr(400),
  saidPaidAt: null,
  invoice: { number: "0217", issueDate: "2027-01-05", dueDate: "2027-01-15", amount: inr(1000) },
  payments: [{ id: ID, amount: inr(400), paidOn: "2027-01-10", method: "upi", givenBack: inr(0) }],
};

describe("a milestone as the family reads it (AC-36.6)", () => {
  it("is what they owe, the invoice and what they paid", () => {
    expect(familyMilestone.parse(MILESTONE)).toEqual(MILESTONE);
  });

  it("refuses anything of the team's rather than passing it on", () => {
    const [paid] = MILESTONE.payments;
    const leaks = [
      { ...MILESTONE, waiveReason: "Goodwill" },
      { ...MILESTONE, invoice: { ...MILESTONE.invoice, internalNotes: "Ask Farah" } },
      { ...MILESTONE, payments: [{ ...paid, reference: "UTR 42" }] },
      { ...MILESTONE, payments: [{ ...paid, by: "Farah" }] },
    ];
    for (const leak of leaks) expect(familyMilestone.safeParse(leak).success).toBe(false);
  });
});

it("lists what is late first, unless it is asked for something else", () => {
  expect(paymentsListQuery.parse({})).toEqual({ limit: 50, view: "late" });
  expect(paymentsListQuery.safeParse({ view: "all" }).success).toBe(false);
});

it("reminds three days before and three times after, a week apart, until AMPM changes it", () => {
  expect(paymentRemindersPolicy.parse({})).toEqual({
    remindDaysBefore: 3,
    remindLateEveryDays: 7,
    remindLateTimes: 3,
  });
  expect(paymentRemindersPolicy.safeParse({ remindLateEveryDays: 0 }).success).toBe(false);
});
