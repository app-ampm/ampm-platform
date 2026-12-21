import { priceRangeAmounts, priceRangeUnit } from "./hotels.format";

describe("a card's price range (B11)", () => {
  it("reads as the two client amounts MoneyText takes", () => {
    const { amount, amountMax } = priceRangeAmounts({
      min: { minor: 1800000, currency: "INR" },
      max: { minor: 2400000, currency: "INR" },
      unit: "per_night",
    });
    expect([amount.minor, amountMax.minor]).toEqual([1800000, 2400000]);
  });

  it("says what the price is for as people say it", () => {
    expect(priceRangeUnit("per_night")).toBe("a night");
    expect(priceRangeUnit("per_plate")).toBe("a plate");
    expect(priceRangeUnit("per_event")).toBe("an event");
    expect(priceRangeUnit("percent")).toBe("on the total");
  });
});
