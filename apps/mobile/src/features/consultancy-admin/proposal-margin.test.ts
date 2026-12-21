import { marginOf, marginOfTyped } from "./proposal-margin";

describe("marginOf", () => {
  it("is what the client pays less what it costs AMPM, and its share of the client's total", () => {
    expect(marginOf(180_000_000, 147_000_000)).toEqual({ amount: "₹3,30,000", percent: "18.3%" });
  });

  it("shows a loss as one", () => {
    expect(marginOf(100_000_00, 110_000_00)?.percent).toBe("-10%");
  });

  it("is nothing while there is no client total to take it from", () => {
    expect(marginOf(0, 100)).toBeNull();
  });
});

describe("marginOfTyped", () => {
  it("waits for both totals to be amounts", () => {
    expect(marginOfTyped("18,00,000", "14,70,000")).toEqual({
      amount: "₹3,30,000",
      percent: "18.3%",
    });
    expect(marginOfTyped("18,00,000", "")).toBeNull();
    expect(marginOfTyped("18 lakh", "14,70,000")).toBeNull();
  });
});
