import { describe, expect, it } from "vitest";

import { CONFIG_REGISTRY } from "./config";
import { marginReport, marginReportRow } from "./report-costs";
import {
  hotelRequestReportQuery,
  hotelRequestReportRow,
  vendorReportRow,
} from "./report-suppliers";
import {
  answerReportQuery,
  answerReportRow,
  budgetReport,
  budgetReportRow,
  weddingReportFilters,
  weddingReportQuery,
} from "./reports";

const ID = "0192f3a0-7d3e-7b1a-9c2f-0000000000a1";
const inr = (minor: number) => ({ minor, currency: "INR" });

const wedding = {
  id: ID,
  code: "AMPM-2026-001",
  name: "Rhea & Aarav",
  client: "The Mehra family",
  dateFrom: "2027-04-21",
  dateTo: "2027-04-23",
  datesTentative: false,
  status: "planning",
};
const paid = {
  planned: inr(10),
  approved: inr(12),
  overPlan: inr(-2),
  received: inr(0),
  late: inr(0),
};

describe("what a report is asked for (TW-83, D-342)", () => {
  it("is about the weddings still going on, a page at a time, unless it says otherwise", () => {
    expect(weddingReportQuery.parse({})).toEqual({ weddings: "current", limit: 50 });
    expect(answerReportQuery.parse({ state: "late", weddings: "all", projectId: ID })).toEqual({
      state: "late",
      weddings: "all",
      projectId: ID,
      limit: 50,
    });
  });

  it("refuses a filter it does not have when it is taken away, so none is left out unsaid", () => {
    expect(weddingReportFilters.safeParse({ status: "live" }).success).toBe(false);
    expect(weddingReportQuery.safeParse({ projectId: "7" }).success).toBe(false);
    expect(hotelRequestReportQuery.safeParse({ from: "21/04/2027" }).success).toBe(false);
  });
});

describe("what a report answers with", () => {
  it("counts a saving as an amount below zero, beside the sums of every row", () => {
    const row = { wedding, lines: 4, approvedLines: 2, ...paid };
    const page = { items: [row], summary: { weddings: 1, ...paid }, nextCursor: null };
    expect(budgetReport.parse({ ...page, truncated: false }).items[0]?.overPlan.minor).toBe(-2);
  });

  it("holds no cost in the report on what families pay, and none in those on vendors and hotels", () => {
    const row = { wedding, lines: 4, approvedLines: 2, ...paid };
    expect(budgetReportRow.safeParse({ ...row, cost: inr(9) }).success).toBe(false);
    const named = { id: ID, name: "Marigold House" };
    const vendor = {
      id: ID,
      wedding: { id: ID, name: "Rhea & Aarav" },
      vendor: named,
      category: "Flowers",
      function: null,
      status: "contracted",
      contract: "signed",
      brings: { total: 2, accepted: 1, late: 0 },
      payment: "part_paid",
    };
    expect(vendorReportRow.safeParse(vendor).success).toBe(true);
    expect(vendorReportRow.safeParse({ ...vendor, paid: inr(9) }).success).toBe(false);
    const request = {
      id: ID,
      client: "The Mehra family",
      wedding: null,
      hotel: "Lake View",
      sentAt: "2026-12-01T10:00:00.000Z",
      status: "client_decision",
      outcome: null,
      holder: null,
      hoursToReply: 5,
      visits: { held: 1, next: null },
      offer: { amount: inr(100), isAccepted: false },
      steps: { total: 0, done: 0, late: 0 },
    };
    expect(hotelRequestReportRow.safeParse(request).success).toBe(true);
    const withCost = { ...request, offer: { ...request.offer, agreedWithHotel: inr(80) } };
    expect(hotelRequestReportRow.safeParse(withCost).success).toBe(false);
  });

  it("shows no approval that was never sent, or that a newer one replaced", () => {
    const answer = {
      id: ID,
      wedding: { id: ID, name: "Rhea & Aarav" },
      recordType: "budget_line",
      title: "Flowers",
      askedAt: "2026-12-01T10:00:00.000Z",
      askedBy: "Priya",
      answerBy: "2026-12-08",
      status: "submitted",
      answeredAt: null,
      isLate: false,
      daysTaken: null,
    };
    expect(answerReportRow.safeParse(answer).success).toBe(true);
    expect(answerReportRow.safeParse({ ...answer, status: "superseded" }).success).toBe(false);
  });

  it("says a margin with no target until AMPM sets one, which it does in per cent", () => {
    const costs = {
      approved: inr(100),
      cost: inr(80),
      spent: inr(0),
      overspent: inr(0),
      margin: inr(20),
      marginPercent: 20,
      uncosted: 0,
    };
    const page = { items: [marginReportRow.parse({ wedding, ...costs })], nextCursor: null };
    const summary = { weddings: 1, ...costs, target: null };
    expect(marginReport.safeParse({ ...page, summary, truncated: false }).success).toBe(true);
    const { schema, default: unset } = CONFIG_REGISTRY["finance.margin_target"];
    expect(unset).toEqual({ percent: 0 });
    expect(schema.safeParse({ percent: 18 }).success).toBe(true);
    expect(schema.safeParse({ percent: 120 }).success).toBe(false);
  });
});
