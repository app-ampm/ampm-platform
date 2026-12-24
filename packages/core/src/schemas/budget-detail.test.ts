import { describe, expect, it } from "vitest";

import {
  budgetFromProposalRequest,
  budgetLineHistory,
  budgetProposal,
  clientBudgetLine,
} from "./budget-detail";

const ID = "0192f1a0-0000-7000-8000-0000000a0001";

describe("what stands behind a line of the budget (D-323)", () => {
  it("keeps what Finance corrected, and who asked, from the family (AC-36.1)", () => {
    expect(Object.keys(budgetLineHistory.shape)).toEqual(["asks", "corrections"]);
    expect(Object.keys(clientBudgetLine.shape)).toEqual([
      "line",
      "showsPlanned",
      "vendorPrice",
      "asks",
    ]);
    const line = Object.keys(clientBudgetLine.shape.line.shape);
    for (const field of ["agreed", "proposal", "internalNotes", "side", "cost", "margin"]) {
      expect(line, field).not.toContain(field);
    }
  });

  it("names a proposal the family accepted by its price to them, and nothing of the hotel's rate", () => {
    expect(Object.keys(budgetProposal.shape)).toEqual([
      "id",
      "hotel",
      "versionNumber",
      "amount",
      "acceptedAt",
    ]);
  });

  it("puts a proposal on the budget by naming it and a category, never a price", () => {
    const request = { proposalId: ID, categoryId: ID };
    expect(budgetFromProposalRequest.parse(request)).toEqual(request);
    const priced = { ...request, amount: { minor: 1, currency: "INR" } };
    expect(budgetFromProposalRequest.safeParse(priced).success).toBe(false);
    expect(budgetFromProposalRequest.safeParse({ proposalId: ID }).success).toBe(false);
  });
});
