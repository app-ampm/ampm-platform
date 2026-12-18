import type {
  ReconciledPaymentView,
  ReconciliationItemView,
  ReconciliationSummary,
  SettlementLineView,
} from "@ampm/core";

import {
  itemAmounts,
  itemReference,
  itemTitle,
  itemTone,
  itemWhen,
  matchedCaption,
  runToast,
} from "./reconciliation.format";

const LINE: SettlementLineView = {
  id: "l1",
  entityId: "pay_1",
  lineType: "payment",
  orderId: "order_1",
  settlementId: "setl_1",
  amount: { minor: 450000, currency: "INR" },
  fee: null,
  tax: null,
  settledAt: null,
  reportDate: "2026-12-17",
};
const PAYMENT: ReconciledPaymentView = {
  id: "p1",
  accountId: "a1",
  accountName: "Kapoor wedding",
  amount: { minor: 499900, currency: "INR" },
  status: "succeeded",
  providerRef: "order_1",
  relatedType: "subscription",
  relatedId: "s1",
  paidAt: "2026-12-15T10:00:00.000Z",
};
const ITEM: ReconciliationItemView = {
  id: "i1",
  kind: "differs",
  status: "open",
  detectedAt: "2026-12-18T06:00:00.000Z",
  line: LINE,
  payment: PAYMENT,
  resolutionNote: null,
  resolvedAt: null,
  resolvedByName: null,
};

describe("reconciliation format (D-239)", () => {
  it("names the account, else what the gateway moved", () => {
    expect(itemTitle(ITEM)).toBe("Kapoor wedding");
    expect(itemTitle({ ...ITEM, payment: null, line: { ...LINE, lineType: "refund" } })).toBe(
      "Refund with no AMPM payment",
    );
  });

  it("shows both sides and the order to look up", () => {
    expect(itemAmounts(ITEM)).toBe("Settled ₹4,500 · AMPM ₹4,999 Succeeded");
    expect(itemReference(ITEM)).toBe("Order order_1");
    expect(itemReference({ ...ITEM, payment: null, line: { ...LINE, orderId: null } })).toBe(
      "Transaction pay_1",
    );
  });

  it("marks open findings and how closed ones ended", () => {
    expect(itemTone(ITEM)).toBe("danger");
    expect(itemTone({ ...ITEM, kind: "not_settled" })).toBe("warning");
    expect(itemTone({ ...ITEM, status: "resolved" })).toBe("neutral");
    const resolved = { ...ITEM, status: "resolved" as const, resolvedAt: ITEM.detectedAt };
    expect(itemWhen({ ...resolved, resolvedByName: "Farah" })).toMatch(/^Resolved .+ by Farah$/);
  });

  it("summarises matching and a run", () => {
    const summary = { ...SUMMARY, linesLast30Days: 14, matchedLast30Days: 12 };
    expect(matchedCaption(summary)).toBe("12 of 14 lines matched in 30 days");
    expect(runToast({ newLines: 3, newItems: 1, failedDays: 1 })).toBe(
      "3 new lines, 1 new finding; 1 day could not be read",
    );
  });
});

const SUMMARY: ReconciliationSummary = {
  open: { not_in_ampm: 0, differs: 0, not_settled: 0 },
  linesLast30Days: 0,
  matchedLast30Days: 0,
  latestReportDate: null,
  policy: { notSettledAfterDays: 4, lookbackDays: 7 },
};
