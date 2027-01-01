import {
  sumBudget,
  type BudgetLineClientView,
  type ClientBudget,
  type FamilyMilestone,
} from "@ampm/core";
import { describe, expect, it } from "vitest";

import { renderStatement } from "./render-statement.js";
import { statementContent } from "./statement-content.js";

const NOW = new Date("2026-12-23T08:00:00Z");
const inr = (rupees: number) => ({ minor: rupees * 100, currency: "INR" as const });
const VENUE = { id: "venue", name: "Venue and rooms" };
const DECOR = { id: "decor", name: "Décor" };

const SANGEET = { id: "sangeet", name: "Sangeet", typeKey: "sangeet" };

const line = (change: Partial<BudgetLineClientView>): BudgetLineClientView => ({
  id: "line",
  category: VENUE,
  function: null,
  title: "Rooms",
  description: null,
  estimate: inr(1_000),
  approved: null,
  status: "draft",
  waitingApprovalId: null,
  ...change,
});

function budgetOf(lines: readonly BudgetLineClientView[], showsPlanned = true): ClientBudget {
  const byCategory = [VENUE, DECOR].flatMap((category) => {
    const own = lines.filter((one) => one.category.id === category.id);
    return own.length > 0 ? [{ category, ...sumBudget(own) }] : [];
  });
  return { lines: [...lines], total: sumBudget(lines), byCategory, byFunction: [], showsPlanned };
}

const milestone = (change: Partial<FamilyMilestone>): FamilyMilestone => ({
  id: "milestone",
  position: 1,
  of: 1,
  name: "On signing",
  amount: inr(500),
  dueDate: "2026-12-15",
  status: "invoiced",
  received: inr(0),
  saidPaidAt: null,
  invoice: { number: "AMPM/001", issueDate: "2026-12-01", dueDate: "2026-12-15", amount: inr(500) },
  payments: [],
  ...change,
});

const contentOf = (
  lines: readonly BudgetLineClientView[],
  milestones: FamilyMilestone[] = [],
  showsPlanned = true,
) => {
  const payments = { reference: "AMPM-2027-0001", milestones };
  const budget = budgetOf(lines, showsPlanned);
  return statementContent({ wedding: "Rhea & Aarav", budget, payments }, NOW);
};

describe("a family's budget statement (CP-24, D-326)", () => {
  it("AC-36.1: adds up to the lines it prints, by category and in all", () => {
    const { figures, lines } = contentOf([
      line({ approved: inr(900), status: "approved" }),
      line({ title: "Suite", estimate: inr(200) }),
      line({ title: "Canopy", category: DECOR, estimate: null, function: SANGEET }),
    ]);
    expect(figures.map(({ value }) => value)).toEqual(["₹1,200", "₹900", "₹0"]);
    expect(lines?.rows.map(({ cells }) => cells)).toEqual([
      ["Venue and rooms", "₹1,200", "₹900"],
      ["Rooms", "₹1,000", "₹900"],
      ["Suite", "₹200", "Not yet"],
      ["Décor", "₹0", "Not yet"],
      ["Canopy", "–", "Not yet"],
      ["In all", "₹1,200", "₹900"],
    ]);
    expect(lines?.rows.at(4)?.detail).toBe("Sangeet");
  });

  it("leaves what is planned out where AMPM keeps it to itself (R7)", () => {
    const { figures, lines } = contentOf([line({ estimate: null })], [], false);
    expect(figures.map(({ label }) => label)).toEqual(["Approved by you", "Paid"]);
    expect(lines?.columns.map(({ header }) => header)).toEqual([
      "What it’s for",
      "Approved by you",
    ]);
    expect(lines?.rows.at(-1)?.cells).toEqual(["In all", "₹0"]);
  });

  it("says where each milestone stands", () => {
    const { milestones } = contentOf(
      [],
      [
        milestone({ status: "paid", received: inr(500) }),
        milestone({}),
        milestone({ dueDate: "2027-01-10" }),
        milestone({ received: inr(200) }),
        milestone({ status: "pending", dueDate: null, amount: null, invoice: null }),
        milestone({ status: "waived" }),
      ],
    );
    expect(milestones?.rows.map(({ cells }) => cells.at(-1))).toEqual([
      "Paid",
      "Late",
      "To pay",
      "₹200 paid",
      "Not yet",
      "Nothing to pay",
    ]);
    expect(milestones?.rows[4]?.cells).toEqual(["On signing", "–", "The rest", "Not yet"]);
    expect(milestones?.rows[0]?.detail).toBe("Invoice AMPM/001");
  });

  it("lists what came by its day, and counts only what AMPM kept", () => {
    const paid = { id: "p", method: "upi" as const, givenBack: inr(0) };
    const { figures, received } = contentOf(
      [],
      [
        milestone({
          received: inr(300),
          payments: [{ ...paid, amount: inr(400), paidOn: "2026-12-10", givenBack: inr(100) }],
        }),
        milestone({
          name: "Before",
          received: inr(500),
          payments: [{ ...paid, amount: inr(500), paidOn: "2026-11-02", method: "bank_transfer" }],
        }),
      ],
    );
    expect(figures.at(-1)).toEqual({ label: "Paid", value: "₹800" });
    expect(received?.rows).toEqual([
      { cells: ["2 November 2026", "Before", "Bank transfer", "₹500"] },
      { cells: ["10 December 2026", "On signing", "UPI", "₹400"], detail: "₹100 given back" },
      { kind: "total", cells: ["Paid in all", "", "", "₹800"] },
    ]);
  });

  it("prints with nothing to say, and with all of it", async () => {
    const empty = contentOf([]);
    expect([empty.lines, empty.milestones, empty.received]).toEqual([null, null, null]);
    for (const content of [empty, contentOf([line({})], [milestone({})])]) {
      const file = await renderStatement(content, new Date("2026-12-23T00:00:00Z"));
      expect(file.subarray(0, 5).toString()).toBe("%PDF-");
    }
  });
});
