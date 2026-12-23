import { describe, expect, it } from "vitest";

import { isPaymentLate, stillOwed } from "./payment-standing";

const inr = (minor: number) => ({ minor, currency: "INR" as const });

describe("whether a payment is late", () => {
  // 23:00 on 15 January in India.
  const dueDay = new Date("2027-01-15T17:30:00Z");
  const dayAfter = new Date("2027-01-15T18:31:00Z");

  it("is once its day is over in India, and not on the day", () => {
    for (const status of ["pending", "invoiced", "issued", "partially_paid"] as const) {
      expect(isPaymentLate({ dueDate: "2027-01-15", status }, dueDay), status).toBe(false);
      expect(isPaymentLate({ dueDate: "2027-01-15", status }, dayAfter), status).toBe(true);
    }
  });

  it("is never one that is settled, not sent yet, or has no day", () => {
    for (const status of ["paid", "waived", "cancelled", "draft"] as const) {
      expect(isPaymentLate({ dueDate: "2027-01-15", status }, dayAfter), status).toBe(false);
    }
    expect(isPaymentLate({ dueDate: null, status: "pending" }, dayAfter)).toBe(false);
  });
});

it("says what is left to pay, which is never less than nothing", () => {
  expect(stillOwed(inr(1000), inr(400))).toEqual(inr(600));
  expect(stillOwed(inr(1000), inr(1200))).toEqual(inr(0));
  expect(stillOwed(null, inr(400))).toBeNull();
});
