import type { BudgetLineInternalView } from "@ampm/core";

import { canBeAsked, groupRows, rowsInView, sumRows } from "./budget-groups";
import {
  BAND,
  budgetOf,
  FLOWERS,
  HALL,
  LIGHTS,
  LINES,
  PHOTOS,
  PHOTOS_AGREED,
  rupees,
  withCost,
} from "./wedding-budget.test-utils";

const rowsOf = (lines: readonly BudgetLineInternalView[]) =>
  lines.map((line) => ({ line, costs: withCost(line) }));
const ROWS = rowsOf(LINES);
const REPLANNED = { ...HALL, estimate: rupees(1_200_000) };
const titles = (rows: ReturnType<typeof rowsInView>) => rows.map(({ line }) => line.title);

describe("which lines a chip shows", () => {
  it("splits them by what they need", () => {
    expect(rowsInView(ROWS, "all")).toHaveLength(4);
    expect(titles(rowsInView(ROWS, "to_ask"))).toEqual(["Flowers", "Lights"]);
    expect(titles(rowsInView(ROWS, "waiting"))).toEqual(["Band and sound"]);
    expect(titles(rowsInView(ROWS, "approved"))).toEqual(["Rooms and the hall"]);
  });

  it("shows an approved line planned at another amount both as approved and as still to ask", () => {
    const rows = rowsOf([REPLANNED]);
    expect(rowsInView(rows, "to_ask")).toHaveLength(1);
    expect(rowsInView(rows, "approved")).toHaveLength(1);
  });

  it("lets the family be asked only about an amount they have not agreed to", () => {
    expect([FLOWERS, REPLANNED].map(canBeAsked)).toEqual([true, true]);
    expect([HALL, BAND, LIGHTS].map(canBeAsked)).toEqual([false, false, false]);
  });
});

describe("a line a vendor's price is for (D-332)", () => {
  it("waits for the family while they choose a vendor, and is asked about in no other way", () => {
    expect(titles(rowsInView(rowsOf([PHOTOS]), "waiting"))).toEqual(["Photography"]);
    expect(rowsInView(rowsOf([PHOTOS]), "to_ask")).toEqual([]);
    expect(canBeAsked(PHOTOS)).toBe(false);
  });

  it("changes with the vendor's next price, until the vendor is off the wedding", () => {
    const replanned = { ...PHOTOS_AGREED, estimate: rupees(400_000) };
    expect(canBeAsked(replanned)).toBe(false);
    const { vendorProposal } = PHOTOS_AGREED;
    const left = vendorProposal && { ...vendorProposal, isStanding: false };
    expect(canBeAsked({ ...replanned, vendorProposal: left })).toBe(true);
  });
});

describe("the lines under their headings", () => {
  const budget = budgetOf(LINES);

  it("adds up each category from the lines it shows, and leaves out an empty one", () => {
    const groups = groupRows(budget, rowsInView(ROWS, "to_ask"), "category", true);
    expect(groups.map(({ name, rows }) => [name, rows.length])).toEqual([["Décor", 2]]);
    expect(groups[0]?.sum.planned).toEqual(rupees(400_000));
  });

  it("puts what is for all of the wedding last when sorted by function", () => {
    const groups = groupRows(budget, ROWS, "function", true);
    expect(groups.map(({ key, name }) => [key === "whole", name])).toEqual([
      [false, "Sangeet"],
      [true, "The whole wedding"],
    ]);
  });

  it("adds up AMPM's costs over approved lines, and only for a reader of all of them (AC-07.2)", () => {
    expect(sumRows(ROWS, true).costs).toMatchObject({
      cost: rupees(820_000),
      margin: rupees(180_000),
      marginPercent: 18,
    });
    expect(sumRows(ROWS, false).costs).toBeNull();
  });
});
