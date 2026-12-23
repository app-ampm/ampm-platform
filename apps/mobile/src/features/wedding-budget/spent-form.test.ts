import type { CostEntry } from "@ampm/core";

import { checkSpent, draftFromSpent, spentBody, spentChanges } from "./spent-form";
import { rupees } from "./wedding-budget.test-utils";

/** Half past midnight on 7 November in India, while it is still the 6th in UTC. */
const NOW = new Date("2026-11-06T19:00:00.000Z");

const ADVANCE: CostEntry = {
  id: "018f0000-0000-7000-8000-0000000b00e1",
  description: "Advance to the florist",
  amount: rupees(60_000),
  incurredAt: "2026-11-02",
  invoiceNumber: null,
  by: "Farah Finance",
  updatedAt: "2026-11-02T06:30:00.000Z",
};

describe("the form for one cost (TW-37, D-324)", () => {
  const draft = draftFromSpent(ADVANCE);

  it("asks for what it was for, an amount above zero and a day that has come", () => {
    expect(checkSpent({ description: " ", amount: "", day: "" }, NOW)).toEqual({
      description: "Say what it was for",
      amount: "Enter the amount",
      day: "Choose a day",
    });
    expect(checkSpent({ ...draft, amount: "0" }, NOW).amount).toBe("Enter an amount above zero");
    expect(checkSpent(draft, NOW)).toEqual({});
  });

  it("goes by the day in India", () => {
    expect(checkSpent({ ...draft, day: "2026-11-07" }, NOW).day).toBeUndefined();
    expect(checkSpent({ ...draft, day: "2026-11-08" }, NOW).day).toBe("That day is still to come");
  });

  it("sends the amount in paise, and of a correction only what changed", () => {
    expect(spentBody(draft)).toEqual({
      description: "Advance to the florist",
      amount: rupees(60_000),
      incurredAt: "2026-11-02",
    });
    expect(spentChanges(draft, ADVANCE)).toEqual({});
    expect(spentChanges({ ...draft, amount: "65000" }, ADVANCE)).toEqual({
      amount: rupees(65_000),
    });
  });
});
