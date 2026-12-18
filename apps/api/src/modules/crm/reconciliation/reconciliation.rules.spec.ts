import { describe, expect, it } from "vitest";

import { Prisma } from "../../../generated/prisma/client.js";
import { judgeLine, paymentMinor } from "./reconciliation.rules.js";

const PAYMENT = {
  id: "p1",
  providerRef: "order_1",
  amount: new Prisma.Decimal("4999.00"),
  currency: "INR",
  status: "succeeded",
};
const LINE = { lineType: "payment" as const, amountMinor: 499900, currency: "INR" };

describe("reconciliation rules (D-239)", () => {
  it("matches a settled payment AMPM recorded the same way", () => {
    expect(paymentMinor(PAYMENT)).toBe(499900);
    expect(judgeLine(LINE, PAYMENT)).toBe("matched");
  });

  it("flags what AMPM has no payment for, refunds included", () => {
    expect(judgeLine(LINE, undefined)).toBe("not_in_ampm");
    expect(judgeLine({ ...LINE, lineType: "refund" }, PAYMENT)).toBe("not_in_ampm");
  });

  it("flags a matched order whose amount, currency or status differs", () => {
    expect(judgeLine({ ...LINE, amountMinor: 450000 }, PAYMENT)).toBe("differs");
    expect(judgeLine({ ...LINE, currency: "USD" }, PAYMENT)).toBe("differs");
    expect(judgeLine(LINE, { ...PAYMENT, status: "failed" })).toBe("differs");
  });
});
