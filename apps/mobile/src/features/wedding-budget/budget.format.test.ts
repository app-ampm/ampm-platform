import { sumBudget } from "@ampm/core";

import { approvedShare, lineChip, lineDetail, lineSummary, uncostedWords } from "./budget.format";
import { BAND, FLOWERS, HALL, LIGHTS } from "./wedding-budget.test-utils";

describe("what a line of the budget says (TW-36, D-323)", () => {
  it("shows where it stands with the family", () => {
    expect(lineChip(FLOWERS).label).toBe("Not asked yet");
    expect(lineChip(BAND).label).toBe("With the family");
    expect(lineChip(HALL)).toEqual({ label: "Approved", tone: "success" });
    // Asked about, and the team's again: they said no, or asked for changes.
    expect(lineChip({ ...BAND, status: "draft" }).label).toBe("Not agreed yet");
  });

  it("names what it is for or what it is sorted under, and one that is kept back", () => {
    expect(lineDetail(HALL, "category")).toBe("The whole wedding");
    expect(lineDetail(HALL, "function")).toBe("Venue and rooms");
    expect(lineDetail(FLOWERS, "category")).toBe("Sangeet. Only the team sees it");
  });

  it("reads as one line to a screen reader, and nothing of what it costs AMPM", () => {
    expect(lineSummary(HALL, "category")).toBe(
      "Rooms and the hall, The whole wedding, planned ₹10,00,000, approved ₹10,00,000, Approved",
    );
    expect(lineSummary(LIGHTS, "category")).toContain("no amount yet, Not asked yet");
  });
});

describe("what the budget comes to", () => {
  it("measures what is approved against the plan, and nothing against no plan", () => {
    expect(approvedShare(sumBudget([HALL]))).toBe(1);
    expect(approvedShare(sumBudget([LIGHTS]))).toBe(0);
  });

  it("says which approved lines the margin leaves out", () => {
    expect(uncostedWords({ uncosted: 0 })).toBeNull();
    expect(uncostedWords({ uncosted: 1 })).toBe(
      "One approved line has no cost yet, so the margin leaves it out.",
    );
    expect(uncostedWords({ uncosted: 2 })).toBe(
      "Two approved lines have no cost yet, so the margin leaves them out.",
    );
  });
});
