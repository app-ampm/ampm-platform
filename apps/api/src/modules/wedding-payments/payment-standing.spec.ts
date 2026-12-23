import { describe, expect, it } from "vitest";

import { Prisma } from "../../generated/prisma/client.js";
import { invoiceStanding, milestoneStanding, movedOn, stillDue } from "./payment-standing.js";

const inr = (rupees: number) => new Prisma.Decimal(rupees);
const paid = (rupees: number) => ({ amount: inr(rupees), refundOfPaymentId: null });
const back = (rupees: number) => ({ amount: inr(rupees), refundOfPaymentId: "a-payment" });

describe("where a milestone and an invoice stand", () => {
  it("counts what was paid, less what was given back, to the paisa", () => {
    expect(movedOn([]).toFixed(2)).toBe("0.00");
    expect(movedOn([paid(0.1), paid(0.2), back(0.05)]).toFixed(2)).toBe("0.25");
  });

  it("puts an invoice by how much of it is paid", () => {
    expect(invoiceStanding(inr(500), inr(0))).toBe("issued");
    expect(invoiceStanding(inr(500), inr(499.99))).toBe("partially_paid");
    expect(invoiceStanding(inr(500), inr(500))).toBe("paid");
    expect(invoiceStanding(inr(500), inr(600))).toBe("paid");
  });

  it("puts a milestone by its money first, and then by its invoice", () => {
    const owed = { amount: inr(500), status: "pending" } as const;
    expect(milestoneStanding(owed, inr(0), false)).toBe("pending");
    expect(milestoneStanding(owed, inr(499), false)).toBe("pending");
    expect(milestoneStanding(owed, inr(499), true)).toBe("invoiced");
    expect(milestoneStanding(owed, inr(500), false)).toBe("paid");
  });

  it("never pays one with no amount, nor moves one AMPM let go", () => {
    const rest = { amount: null, status: "pending" } as const;
    expect(milestoneStanding(rest, inr(0), false)).toBe("pending");
    const gone = { amount: inr(500), status: "waived" } as const;
    expect(milestoneStanding(gone, inr(500), true)).toBe("waived");
  });

  it("adds up what is still due, and takes nothing off for one paid too much or with no amount", () => {
    const owed = [
      { id: "part", amount: inr(500) },
      { id: "over", amount: inr(100) },
      { id: "open", amount: null },
      { id: "whole", amount: inr(50) },
    ];
    const moved = new Map([
      ["part", inr(200)],
      ["over", inr(120)],
    ]);
    expect(stillDue(owed, moved).toFixed(2)).toBe("350.00");
    expect(stillDue([], moved).toFixed(2)).toBe("0.00");
  });
});
