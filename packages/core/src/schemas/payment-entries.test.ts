import { describe, expect, it } from "vitest";

import { paymentEntryRequest, paymentReason } from "./payment-entries";

const PAID = {
  amount: { minor: 5_00_000_00, currency: "INR" },
  paidOn: "2027-01-15",
  reference: "UTR 42",
};

describe("writing down money that moved", () => {
  it("is a bank transfer unless it says otherwise", () => {
    expect(paymentEntryRequest.parse(PAID).method).toBe("bank_transfer");
    expect(paymentEntryRequest.parse({ ...PAID, method: "cheque" }).method).toBe("cheque");
  });

  it("is never the gateway's: nothing about a wedding is paid online (Q4, Q10)", () => {
    expect(paymentEntryRequest.safeParse({ ...PAID, method: "gateway" }).success).toBe(false);
  });

  it("needs an amount above zero, a day and the bank's reference", () => {
    const nothing = { minor: 0, currency: "INR" };
    expect(paymentEntryRequest.safeParse({ ...PAID, amount: nothing }).success).toBe(false);
    expect(paymentEntryRequest.safeParse({ ...PAID, paidOn: "soon" }).success).toBe(false);
    expect(paymentEntryRequest.safeParse({ ...PAID, reference: "  " }).success).toBe(false);
  });
});

it("asks why before something is let go", () => {
  expect(paymentReason.safeParse({ reason: " " }).success).toBe(false);
  expect(paymentReason.parse({ reason: " Paid in kind " })).toEqual({ reason: "Paid in kind" });
});
