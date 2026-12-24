import { BUDGETS_VIEW, isUnderTarget, marginBars, marginText } from "./report-views";
import { BUDGETS, MARGIN_ROW, MARGINS, OTHER_MARGIN_ROW } from "./reports.test-utils";

describe("how a report is drawn (D-342)", () => {
  it("draws amounts short and reads them in full, each a share of the largest", () => {
    const [planned, approved, paid] = BUDGETS_VIEW.bars(BUDGETS);
    expect(planned).toMatchObject({ value: "₹50 L", spoken: "₹50,00,000", fraction: 1 });
    expect(approved?.fraction).toBeCloseTo(0.8);
    expect(paid?.fraction).toBeCloseTo(0.12);
  });

  it("draws the weddings that leave least first, and says which are under the target", () => {
    const nothingYet = { ...MARGIN_ROW, marginPercent: null };
    const bars = marginBars([OTHER_MARGIN_ROW, MARGIN_ROW, nothingYet], MARGINS.target);
    expect(bars.map(({ label, value, isShort }) => [label, value, isShort])).toEqual([
      ["Ananya & Kabir", "16.1%, under", true],
      ["Meera & Dev", "24%", false],
    ]);
  });

  it("draws a loss with no bar rather than one the wrong way", () => {
    const loss = { ...MARGIN_ROW, marginPercent: -4 };
    expect(marginBars([loss], null)).toMatchObject([{ value: "-4%", fraction: 0 }]);
  });

  it("calls nothing under a target nobody set", () => {
    expect(isUnderTarget(MARGIN_ROW, null)).toBe(false);
    expect(isUnderTarget({ marginPercent: 18 }, { percent: 18, under: 0 })).toBe(false);
    expect(marginText(16.1, false)).toBe("16.1%");
  });
});
