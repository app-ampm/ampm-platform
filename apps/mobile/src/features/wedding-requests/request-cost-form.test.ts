import { budgetOf, FLOWERS, HALL, rupees } from "../wedding-budget/wedding-budget.test-utils";
import {
  checkCost,
  costBody,
  costDetail,
  costWords,
  draftFromCost,
  draftStanding,
  largeWords,
  shareWords,
} from "./request-cost-form";
import { COST, SONGS } from "./wedding-requests.test-utils";

const draft = (overrides: Partial<ReturnType<typeof draftFromCost>> = {}) => ({
  ...draftFromCost(null),
  lineId: HALL.id,
  amount: "50000",
  ...overrides,
});

describe("what a change would cost (AC-29.2, D-327)", () => {
  it("starts empty, or from what was said", () => {
    expect(draftFromCost(null)).toEqual({ lineId: "", way: "more", amount: "" });
    expect(draftFromCost({ ...COST, amount: rupees(-70_000) })).toEqual({
      lineId: COST.line.id,
      way: "less",
      amount: "70000",
    });
  });

  it("asks for a line and an amount above zero", () => {
    expect(checkCost(draftFromCost(null))).toEqual({
      lineId: "Choose the line it falls on",
      amount: "Enter the amount",
    });
    expect(checkCost(draft({ amount: "0" })).amount).toBe("Enter an amount above zero");
    expect(checkCost(draft())).toEqual({ lineId: undefined, amount: undefined });
  });

  it("sends more as it is, and less below zero", () => {
    const sent = (amount: number) => ({ cost: { lineId: HALL.id, amount: rupees(amount) } });
    expect(costBody(draft())).toEqual(sent(50_000));
    expect(costBody(draft({ way: "less" }))).toEqual(sent(-50_000));
    expect(costBody(draft({ amount: "lots" }))).toBeNull();
  });

  it("weighs it while it is typed, by the budget's own limits", () => {
    const budget = budgetOf([FLOWERS, HALL]);
    const standing = (amount: string) => draftStanding(draft({ amount }), budget);
    expect(standing("50000")).toEqual({
      ofLine: 5,
      ofTotal: 3.6,
      isLarge: false,
      needsSuperAdmin: false,
    });
    expect(standing("100000")?.isLarge).toBe(true);
    expect(standing("300000")?.needsSuperAdmin).toBe(true);
    expect(standing("")).toBeNull();
    expect(draftStanding(draft({ lineId: "" }), budget)).toBeNull();
    expect(draftStanding(draft(), undefined)).toBeNull();
  });

  it("says how much it is, and what a yes to a large one does", () => {
    expect(costWords(COST)).toBe("₹70,000 more on Flowers");
    expect(costWords(null)).toBeNull();
    expect(shareWords({ ofLine: null, ofTotal: 0.8 })).toBe("0.8% of the whole budget");
    expect(shareWords({ ofLine: null, ofTotal: null })).toBeUndefined();
    expect(largeWords({ isLarge: false, needsSuperAdmin: false })).toBeNull();
    expect(largeWords({ isLarge: true, needsSuperAdmin: true })).toMatch(/^Only a Super Admin/);
  });

  it("says what comes next: a yes, the budget, or nothing more", () => {
    const at = (status: typeof SONGS.status) => costDetail({ ...SONGS, cost: COST, status });
    expect(at("under_review")).toBe(
      "17.5% of the line, 4.2% of the whole budget. After a yes, everyone it touches is asked to look again.",
    );
    expect(at("accepted")).toBe("Plan it into Flowers on the budget, and ask the family there.");
    expect(at("implemented")).toBe("17.5% of the line, 4.2% of the whole budget.");
    expect(costDetail(SONGS)).toMatch(/^Say it before you say yes/);
  });
});
