import {
  AGREED,
  DRAFT,
  LINE,
  quoteFixture,
  withoutCost,
} from "../vendor-prices/vendor-prices.test-utils";
import { rupees } from "../wedding-budget/wedding-budget.test-utils";
import { CHOSEN, WAITING } from "../wedding-vendors/wedding-vendors.test-utils";
import { FRAMES_BILL, WITH_FRAMES } from "./vendor-delivery.test-utils";
import { askedAndPaid, newBillFrom, newContractWith } from "./vendor-papers";

const COVERED = { ...WITH_FRAMES, lines: [{ ...LINE, status: "approved" as const }] };
const NOTHING = { version: undefined, quote: undefined };

describe("what a new contract starts from", () => {
  it("is the price the family agreed to, what it costs AMPM, and its line of the budget", () => {
    expect(newContractWith(CHOSEN, { version: AGREED, quote: undefined }, [])).toEqual({
      optionId: CHOSEN.id,
      title: "Photography",
      cost: AGREED.cost,
      lineIds: [LINE.id],
    });
  });

  it("is their latest quote where the price says no cost, and only the work before there is a price", () => {
    const quote = quoteFixture({ amount: rupees(180_000) });
    const known = { version: withoutCost(DRAFT), quote };
    expect(newContractWith(CHOSEN, known, [])).toMatchObject({
      cost: rupees(180_000),
      lineIds: [],
    });
    expect(newContractWith(WAITING, NOTHING, [])).toEqual({
      optionId: WAITING.id,
      title: "Photography, Sangeet",
      cost: null,
      lineIds: [],
    });
  });

  it("leaves out a line another contract covers, unless that one was ended", () => {
    const figures = { version: AGREED, quote: undefined };
    expect(newContractWith(CHOSEN, figures, [COVERED]).lineIds).toEqual([]);
    const ended = { ...COVERED, status: "terminated" as const };
    expect(newContractWith(CHOSEN, figures, [ended]).lineIds).toEqual([LINE.id]);
  });
});

describe("what an invoice starts from", () => {
  const figures = { version: AGREED, quote: undefined };

  it("is the one line their contract covers, or the one the price is on", () => {
    expect(newBillFrom(CHOSEN, NOTHING, [COVERED])).toEqual({
      optionId: CHOSEN.id,
      lineId: LINE.id,
    });
    expect(newBillFrom(CHOSEN, figures, []).lineId).toBe(LINE.id);
    expect(newBillFrom(CHOSEN, NOTHING, []).lineId).toBeNull();
  });

  it("adds up what was asked and paid, without what was cancelled", () => {
    const other = { ...FRAMES_BILL, cost: rupees(30_000), paid: rupees(0) };
    expect(askedAndPaid([FRAMES_BILL, other])).toBe("₹1,50,000 asked for, ₹60,000 paid");
    expect(askedAndPaid([{ ...FRAMES_BILL, status: "cancelled" }])).toBeNull();
  });
});
