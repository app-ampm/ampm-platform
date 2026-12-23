import { describe, expect, it } from "vitest";

import {
  budgetAskRequest,
  budgetCorrectionRequest,
  budgetLineClientView,
  budgetLineCreateRequest,
  budgetLineFinanceView,
  budgetLineInternalView,
  budgetLineUpdateRequest,
  budgetSharingRequest,
  clientBudget,
  weddingBudget,
} from "./budget";

const ID = "0192f1a0-0000-7000-8000-0000000a0001";
const inr = (minor: number) => ({ minor, currency: "INR" });

describe("the three answers about a line (AC-36.1)", () => {
  const COSTS = ["cost", "margin", "marginPercent"];
  const TEAM_ONLY = ["internalNotes", "side", "clientVisible", "agreed", "asked"];

  it("have no field for what their reader may not know", () => {
    const client = Object.keys(budgetLineClientView.shape);
    const team = Object.keys(budgetLineInternalView.shape);
    for (const field of [...COSTS, ...TEAM_ONLY]) expect(client).not.toContain(field);
    for (const field of COSTS) expect(team).not.toContain(field);
    expect(Object.keys(budgetLineFinanceView.shape)).toEqual(expect.arrayContaining(COSTS));
    expect(Object.keys(clientBudget.shape)).not.toContain("costs");
    expect(Object.keys(weddingBudget.shape)).not.toContain("costs");
  });
});

describe("what the team sends", () => {
  it("adds a line with its category and what it is for, and says nothing of a cost it was not given", () => {
    const line = budgetLineCreateRequest.parse({ categoryId: ID, title: " Flowers " });
    expect(line).toMatchObject({ title: "Flowers", functionId: null, estimate: null, side: null });
    expect(line).not.toHaveProperty("cost");
    expect(budgetLineCreateRequest.safeParse({ categoryId: ID, title: " " }).success).toBe(false);
  });

  it("never carries an approved amount, a status, or whether the family sees the line", () => {
    const fields = { approved: inr(1), status: "approved", clientVisible: true };
    for (const [field, value] of Object.entries(fields)) {
      const change = budgetLineUpdateRequest.safeParse({ [field]: value });
      expect(change.success, field).toBe(false);
    }
    expect(budgetLineUpdateRequest.safeParse({}).success).toBe(false);
  });

  it("takes amounts from nothing up to the largest the column holds", () => {
    const takes = (minor: number) =>
      budgetLineUpdateRequest.safeParse({ estimate: inr(minor) }).success;
    expect([0, 99_999_999_999_999].map(takes)).toEqual([true, true]);
    expect([-1, 100_000_000_000_000].map(takes)).toEqual([false, false]);
  });

  it("names each line once when it shares or asks, and a reason when it corrects", () => {
    const twice = { lineIds: [ID, ID] };
    expect(budgetSharingRequest.safeParse({ ...twice, clientVisible: true }).success).toBe(false);
    expect(budgetAskRequest.safeParse(twice).success).toBe(false);
    expect(budgetAskRequest.safeParse({ lineIds: [] }).success).toBe(false);
    expect(budgetAskRequest.safeParse({ lineIds: [ID] }).success).toBe(true);
    const correction = { approved: inr(5), reason: " " };
    expect(budgetCorrectionRequest.safeParse(correction).success).toBe(false);
  });
});
