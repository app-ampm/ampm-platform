import { describe, expect, it } from "vitest";

import {
  lineMargin,
  marginPercent,
  overPlan,
  overspend,
  sumBudget,
  sumBudgetCosts,
} from "./budget-sums";

const inr = (minor: number) => ({ minor, currency: "INR" as const });
const line = (
  estimate: number | null,
  approved: number | null,
  cost: number | null = null,
  spent = 0,
) => ({
  spent: inr(spent),
  estimate: estimate === null ? null : inr(estimate),
  approved: approved === null ? null : inr(approved),
  cost: cost === null ? null : inr(cost),
});

describe("sumBudget (AC-07.2)", () => {
  it("adds what is planned and what is approved, a missing amount being nothing", () => {
    expect(sumBudget([line(1000, 900), line(500, null), line(null, null)])).toEqual({
      planned: inr(1500),
      approved: inr(900),
      lines: 3,
    });
    expect(sumBudget([])).toEqual({ planned: inr(0), approved: inr(0), lines: 0 });
  });
});

describe("a margin", () => {
  it("is what is left of the price, to one decimal, and may be a loss", () => {
    expect(marginPercent(inr(10_940), inr(8_945))).toBe(18.2);
    expect(marginPercent(inr(1000), inr(1100))).toBe(-10);
    expect(marginPercent(inr(0), inr(500))).toBeNull();
  });

  it("goes by the approved amount, by the planned one before that, and is unknown without a cost", () => {
    expect(lineMargin(line(1000, 800, 600))).toEqual({ margin: inr(200), marginPercent: 25 });
    expect(lineMargin(line(1000, null, 600))).toEqual({ margin: inr(400), marginPercent: 40 });
    for (const unknown of [line(1000, 800), line(null, null, 600)]) {
      expect(lineMargin(unknown)).toEqual({ margin: null, marginPercent: null });
    }
  });
});

describe("sumBudgetCosts", () => {
  it("counts approved lines alone, and leaves out, by number, those nobody has costed", () => {
    const lines = [line(1000, 1000, 800, 300), line(500, 500), line(700, null, 100)];
    expect(sumBudgetCosts(lines)).toEqual({
      cost: inr(800),
      spent: inr(300),
      margin: inr(200),
      marginPercent: 20,
      uncosted: 1,
    });
  });

  it("counts what was spent on every line, whether or not the family has approved it", () => {
    const lines = [line(1000, 1000, 800, 300), line(700, null, null, 250)];
    expect(sumBudgetCosts(lines).spent).toEqual(inr(550));
  });

  it("says nothing of a margin while nothing is approved", () => {
    expect(sumBudgetCosts([line(500, null, 100)])).toMatchObject({
      cost: inr(0),
      marginPercent: null,
      uncosted: 0,
    });
  });
});

describe("overPlan (D-342)", () => {
  it("compares what is approved with what was planned for the same lines, and leaves the others out", () => {
    const overAndUnder = [line(1000, 1200), line(500, 400)];
    expect(overPlan([...overAndUnder, line(900, null), line(null, 300)])).toEqual(inr(100));
  });

  it("is below zero when the family approved less, and nothing while they approved nothing", () => {
    expect(overPlan([line(1000, 800)])).toEqual(inr(-200));
    expect(overPlan([line(1000, null)])).toEqual(inr(0));
  });
});

describe("overspend", () => {
  it("is what went out past the expected cost, and nothing while there is none to go past", () => {
    expect(overspend({ cost: inr(800), spent: inr(850) })).toEqual(inr(50));
    expect(overspend({ cost: inr(800), spent: inr(800) })).toBeNull();
    expect(overspend({ cost: null, spent: inr(800) })).toBeNull();
  });
});
