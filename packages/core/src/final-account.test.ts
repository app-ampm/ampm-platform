import { describe, expect, it } from "vitest";

import { costOf, leftOf, shiftOf } from "./final-account";
import { finalAccountMoveRequest, finalAccountPolicy } from "./schemas/final-account";

const inr = (minor: number) => ({ minor, currency: "INR" as const });
const costs = { hotelCost: inr(200_00), vendorCost: inr(150_00), otherCost: inr(10_00) };
const kept = { billed: inr(800_00), paid: inr(600_00), ...costs };

describe("what a wedding came to (D-426)", () => {
  it("is what was billed less what it cost, whoever that was paid to", () => {
    expect(costOf(kept)).toEqual(inr(360_00));
    expect(leftOf(kept)).toEqual({ cost: inr(360_00), margin: inr(440_00), marginPercent: 55 });
  });

  it("may be a loss, and is no part of nothing", () => {
    expect(leftOf({ ...kept, billed: inr(300_00) }).margin).toEqual(inr(-60_00));
    expect(leftOf({ ...kept, billed: inr(0) })).toMatchObject({ marginPercent: null });
  });

  it("says the same while only money for what was in it already moves", () => {
    expect(shiftOf(kept, { billed: inr(800_00), ...costs })).toBeNull();
  });

  it("says how much more was billed and spent since", () => {
    const now = { billed: inr(850_00), ...costs, vendorCost: inr(190_00) };
    expect(shiftOf(kept, now)).toEqual({ billed: inr(50_00), cost: inr(40_00) });
  });

  it("has moved too when a cost went from one side to the other", () => {
    const now = { billed: inr(800_00), ...costs, hotelCost: inr(190_00), vendorCost: inr(160_00) };
    expect(shiftOf(kept, now)).toEqual({ billed: inr(0), cost: inr(0) });
  });
});

describe("moving a final account", () => {
  it("goes back only with a word on why", () => {
    const back = finalAccountMoveRequest.safeParse({ status: "draft", version: 2, reason: " " });
    expect(back.error?.issues).toMatchObject([
      { path: ["reason"], message: "Say why it goes back" },
    ]);
    expect(finalAccountMoveRequest.parse({ status: "approved", version: 2 }).reason).toBeNull();
  });

  it("asks for a second person unless AMPM says otherwise", () => {
    expect(finalAccountPolicy.parse({})).toEqual({ secondPerson: true });
  });
});
