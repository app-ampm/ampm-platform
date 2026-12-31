import { describe, expect, it } from "vitest";

import { venuePlansOf } from "./venue-plan";

const venue = (row: Partial<Parameters<typeof venuePlansOf>[0][number]>) => ({
  rowId: "r1",
  name: "Rooftop Terrace",
  setting: "outdoor",
  lengthM: "24",
  widthM: "10",
  ...row,
});

describe("venuePlansOf", () => {
  it("draws a venue from its own length and width, open sides dashed, and says both", () => {
    expect(venuePlansOf([venue({})])).toEqual([
      {
        key: "r1",
        name: "Rooftop Terrace",
        long: 24,
        short: 10,
        share: 1,
        isOpen: true,
        words: "24 × 10 metres, outdoor",
      },
    ]);
  });

  it("keeps every venue at one scale, lying along its longer side", () => {
    const plans = venuePlansOf([
      venue({ setting: "indoor", lengthM: "20", widthM: "40" }),
      venue({ rowId: "r2", name: " ", setting: "", lengthM: "10", widthM: "5" }),
    ]);
    expect(plans.map(({ long, short, share, isOpen }) => [long, short, share, isOpen])).toEqual([
      [40, 20, 1, false],
      [10, 5, 0.25, false],
    ]);
    expect(plans.map(({ name, words }) => `${name}: ${words}`)).toEqual([
      "Rooftop Terrace: 20 × 40 metres, indoor",
      "Venue 2: 10 × 5 metres",
    ]);
  });

  it("draws nothing for a venue not measured, or half typed", () => {
    for (const row of [{ widthM: "" }, { lengthM: "about 20" }, { lengthM: "0" }])
      expect(venuePlansOf([venue(row)])).toEqual([]);
  });
});
