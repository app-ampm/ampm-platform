import { describe, expect, it } from "vitest";

import { Prisma } from "../../../generated/prisma/client.js";
import type { PaymentRow } from "./payments.repository.js";
import { toPaymentFinanceView } from "./payments.view.js";

function row(overrides: Partial<PaymentRow> = {}): PaymentRow {
  return {
    id: "0192f3a0-7d3e-7b1a-9c2f-000000000001",
    accountId: "0192f3a0-7d3e-7b1a-9c2f-000000000002",
    accountName: "The Sharmas",
    direction: "inbound",
    purpose: "subscription",
    amount: new Prisma.Decimal("25000.00"),
    currency: "INR",
    method: "bank_transfer",
    status: "succeeded",
    provider: null,
    providerRef: "manual_0192f3a0-7d3e-7b1a-9c2f-000000000003",
    reference: "UTR-1",
    relatedType: "subscription",
    relatedId: "0192f3a0-7d3e-7b1a-9c2f-000000000003",
    paidAt: new Date("2026-11-08T10:00:00.000Z"),
    recordedBy: "0192f3a0-7d3e-7b1a-9c2f-000000000004",
    createdAt: new Date("2026-11-08T09:00:00.000Z"),
    ...overrides,
  };
}

describe("toPaymentFinanceView", () => {
  it("serialises the finance view with money in integer paise and ISO dates", () => {
    const view = toPaymentFinanceView(row());
    // 25,000.00 rupees → 2,500,000 paise, no floating point (data.md money path).
    expect(view.amount.minor).toBe(2_500_000);
    expect(view.amount.currency).toBe("INR");
    expect(view.paidAt).toBe("2026-11-08T10:00:00.000Z");
    expect(view.createdAt).toBe("2026-11-08T09:00:00.000Z");
    expect(view.direction).toBe("inbound");
    expect(view.providerRef).toBe("manual_0192f3a0-7d3e-7b1a-9c2f-000000000003");
    // What Finance matches to the bank statement (D-262).
    expect(view.reference).toBe("UTR-1");
    expect(view.recordedBy).toBe("0192f3a0-7d3e-7b1a-9c2f-000000000004");
    // Finance cannot read accounts, so the ledger row names whose payment it is (D-127).
    expect(view.accountName).toBe("The Sharmas");
  });

  it("passes nullable finance fields through unchanged", () => {
    const view = toPaymentFinanceView(
      row({ paidAt: null, provider: null, providerRef: null, reference: null, recordedBy: null }),
    );
    expect(view.paidAt).toBeNull();
    expect(view.provider).toBeNull();
    expect(view.providerRef).toBeNull();
    expect(view.reference).toBeNull();
    expect(view.recordedBy).toBeNull();
  });
});
