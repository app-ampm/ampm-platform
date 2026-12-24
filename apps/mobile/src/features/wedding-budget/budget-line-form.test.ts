import {
  budgetLineBody,
  budgetLineChanges,
  checkBudgetLine,
  choicesOf,
  draftFromLine,
  functionChoices,
  rupeesFault,
} from "./budget-line-form";
import { DECOR, FLOWERS, HALL, ROOMS, rupees, withCost } from "./wedding-budget.test-utils";

describe("the form of a budget line (TW-36, D-323)", () => {
  const EMPTY = draftFromLine(null);

  it("asks only for what it is for and a category", () => {
    expect(checkBudgetLine(EMPTY)).toEqual({
      title: "Say what it is for",
      categoryId: "Choose a category",
      planned: undefined,
      cost: undefined,
    });
  });

  it("takes amounts in rupees, and says what is wrong with one", () => {
    expect(rupeesFault("", "cost")).toBeUndefined();
    expect(rupeesFault("", "right amount", true)).toBe("Enter the right amount");
    expect(rupeesFault("2,50,000", "cost")).toBeUndefined();
    expect(rupeesFault("12 lakh", "cost")).toBe("Enter the cost in rupees, such as 25000");
    expect(rupeesFault("9999999999999", "cost")).toBe("That is more than a line can hold");
  });

  it("sends a cost only from someone who may set one", () => {
    const draft = { ...EMPTY, title: " Lights ", categoryId: DECOR.id, planned: "250000" };
    const body = { title: "Lights", categoryId: DECOR.id, functionId: null, side: null };
    expect(budgetLineBody(draft, false)).toMatchObject({ ...body, estimate: rupees(250_000) });
    expect(budgetLineBody(draft, false)).not.toHaveProperty("cost");
    expect(budgetLineBody(draft, true)).toHaveProperty("cost", null);
  });

  it("sends only what an edit changed", () => {
    const line = withCost(FLOWERS);
    const draft = draftFromLine(line);
    expect(budgetLineChanges(draft, line, true)).toEqual({});
    expect(budgetLineChanges({ ...draft, planned: "" }, line, true)).toEqual({ estimate: null });
    expect(budgetLineChanges({ ...draft, cost: "310000" }, line, true)).toEqual({
      cost: rupees(310_000),
    });
  });
});

describe("the choices of a line", () => {
  it("keep its own category while that is retired, and start with the whole wedding", () => {
    expect(choicesOf([DECOR], ROOMS).map(({ label }) => label)).toEqual([
      "Venue and rooms",
      "Décor",
    ]);
    expect(choicesOf([ROOMS], HALL.category)).toHaveLength(1);
    expect(functionChoices([], null).map(({ label }) => label)).toEqual(["The whole wedding"]);
  });
});
