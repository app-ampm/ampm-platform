import type { WeddingBudget } from "@ampm/core";

import { planOf } from "./budget-plan";
import { rupees } from "./wedding-budget.test-utils";

/** Categories by what each is planned and approved at, in lakhs. */
const budgetOfRooms = (
  rooms: Readonly<Record<string, readonly [number, number]>>,
): Pick<WeddingBudget, "byCategory"> => ({
  byCategory: Object.entries(rooms).map(([name, [planned, approved]], index) => ({
    category: { id: `category-${index}`, name },
    planned: rupees(planned * 100_000),
    approved: rupees(approved * 100_000),
    lines: 1,
  })),
});

const BUDGET = budgetOfRooms({
  Décor: [8, 0],
  Venue: [42, 42],
  Film: [16, 7],
  Gifts: [0, 0],
  Food: [11, 11],
  Music: [6, 3],
});

const names = (rooms: ReturnType<typeof planOf>) => rooms.map(({ name }) => name);

describe("the budget as the plan of a house (AFinance)", () => {
  it("has a room for each category with a plan, the dearest first", () => {
    expect(names(planOf(BUDGET, "all"))).toEqual(["Venue", "Film", "Food", "Décor", "Music"]);
  });

  it("has one room on a phone for those too small to hold their words", () => {
    const rooms = planOf(BUDGET, "largest");
    expect(names(rooms)).toEqual(["Venue", "Film", "Three others"]);
    expect(rooms.at(-1)).toMatchObject({
      planned: rupees(2_500_000).minor,
      approved: rupees(1_400_000).minor,
    });
  });

  it("leaves one small room by itself, as there is nothing to join it to", () => {
    const budget = budgetOfRooms({ Venue: [90, 90], Music: [5, 0] });
    expect(names(planOf(budget, "largest"))).toEqual(["Venue", "Music"]);
  });
});
