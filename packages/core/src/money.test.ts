import { describe, expect, it } from "vitest";

import {
  clientAmount,
  formatAmount,
  formatLongAmount,
  formatShortAmount,
  internalAmount,
} from "./money";

describe("money", () => {
  it("formats whole rupees with Indian grouping", () => {
    expect(formatAmount(clientAmount(123456700))).toBe("₹12,34,567");
  });

  it("shows paise only when present", () => {
    expect(formatAmount(clientAmount(123450))).toBe("₹1,234.50");
  });

  it("shortens an amount or a range to thousands, lakh and crore", () => {
    expect(formatShortAmount(clientAmount(1800000), clientAmount(2400000))).toBe("₹18–24K");
    expect(formatShortAmount(clientAmount(1500000), clientAmount(1950000))).toBe("₹15–19.5K");
    expect(formatShortAmount(clientAmount(8000000), clientAmount(12000000))).toBe("₹80K–1.2 L");
    expect(formatShortAmount(clientAmount(1250000000))).toBe("₹1.3 Cr");
    expect(formatShortAmount(clientAmount(900000), clientAmount(1400000))).toBe("₹9–14K");
  });

  it("keeps a small amount in full", () => {
    expect(formatShortAmount(clientAmount(320000), clientAmount(380000))).toBe("₹3,200–3,800");
    expect(formatShortAmount(clientAmount(90000), clientAmount(90000))).toBe("₹900");
  });

  it("says a large amount in lakh and crore, and a small one in full", () => {
    expect(formatLongAmount(clientAmount(1_34_00_000_00))).toBe("₹1.34 crore");
    expect(formatLongAmount(clientAmount(50_00_000_00))).toBe("₹50 lakh");
    expect(formatLongAmount(clientAmount(62_50_000_00))).toBe("₹62.5 lakh");
    expect(formatLongAmount(clientAmount(95_000_00))).toBe("₹95,000");
    const [low, high] = [clientAmount(65_00_000_00), clientAmount(80_00_000_00)];
    expect(formatLongAmount(low, high)).toBe("₹65–80 lakh");
    expect(formatLongAmount(low, clientAmount(1_20_00_000_00))).toBe("₹65 lakh–1.2 crore");
    expect(formatLongAmount(low, low)).toBe("₹65 lakh");
    expect(formatLongAmount(low, null)).toBe("₹65 lakh");
  });

  it("refuses fractional minor units", () => {
    expect(() => clientAmount(10.5)).toThrow(RangeError);
  });

  it("keeps the audience in the type", () => {
    const internal = internalAmount(1000);
    // @ts-expect-error an internal amount is not a client amount
    const leaked: ReturnType<typeof clientAmount> = internal;
    expect(leaked.minor).toBe(1000);
  });
});
