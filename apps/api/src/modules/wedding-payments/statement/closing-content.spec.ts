import type { FamilyMilestone } from "@ampm/core";
import { describe, expect, it } from "vitest";

import { closingContent } from "./closing-content.js";
import { renderClosing } from "./render-closing.js";

const NOW = new Date("2027-01-10T06:00:00Z");
const inr = (minor: number) => ({ minor, currency: "INR" as const });

const milestone = (over: Partial<FamilyMilestone>): FamilyMilestone => ({
  ...{ id: "0192f3a0-7d3e-7b1a-9c2f-000000000001", position: 1, of: 2, name: "Booking" },
  ...{ amount: inr(5_00_000_00), dueDate: "2026-11-01", status: "paid", saidPaidAt: null },
  received: inr(5_00_000_00),
  invoice: {
    ...{ number: "AMPM-001", issueDate: "2026-10-20", dueDate: "2026-11-01" },
    amount: inr(5_00_000_00),
  },
  payments: [],
  ...over,
});

const of = (milestones: readonly FamilyMilestone[]) =>
  closingContent({ wedding: "Rhea & Aarav", reference: "WED-2026-0007", milestones }, NOW);

describe("a family's closing statement (AC-15.4)", () => {
  it("says what was invoiced, what was paid and what is left", () => {
    const rest = { ...milestone({}), name: "The rest", status: "invoiced" as const };
    const { figures, about, foot } = of([milestone({}), { ...rest, received: inr(2_00_000_00) }]);
    expect(figures).toEqual([
      { label: "Invoiced", value: "₹10,00,000" },
      { label: "Paid", value: "₹7,00,000" },
      { label: "Left to pay", value: "₹3,00,000" },
    ]);
    expect(about).toContain("What your wedding came to, as it stood on 10 January 2027");
    expect(foot).toContain("not an invoice");
  });

  it("still asks for a milestone nobody paid, where another was paid twice", () => {
    const rest = { ...milestone({}), name: "The rest", status: "invoiced" as const };
    const { figures } = of([
      milestone({ received: inr(6_00_000_00) }),
      { ...rest, received: inr(0) },
    ]);
    expect(figures.map(({ value }) => value)).toEqual(["₹10,00,000", "₹6,00,000", "₹5,00,000"]);
  });

  it("asks nothing more for a milestone AMPM let go", () => {
    const { figures, milestones } = of([
      milestone({ status: "waived", received: inr(2_00_000_00) }),
      milestone({ name: "The rest", status: "waived", received: inr(0), invoice: null }),
    ]);
    expect(figures.map(({ value }) => value)).toEqual(["₹2,00,000", "₹2,00,000", "₹0"]);
    expect(milestones?.rows.map(({ cells }) => cells.at(-1))).toEqual([
      "Nothing to pay",
      "Nothing to pay",
    ]);
  });

  it("has no word of a cost or a margin", () => {
    expect(JSON.stringify(of([milestone({})]))).not.toMatch(/cost|margin|vendor|spent/i);
  });

  it("is a PDF, the same one to the byte for the same day", async () => {
    const content = of([milestone({})]);
    const [one, other] = [await renderClosing(content, NOW), await renderClosing(content, NOW)];
    expect(one.subarray(0, 5).toString()).toBe("%PDF-");
    expect(one.equals(other)).toBe(true);
  });

  it("says so when AMPM asked for nothing", () => {
    expect(of([])).toMatchObject({ milestones: null, received: null });
  });
});
