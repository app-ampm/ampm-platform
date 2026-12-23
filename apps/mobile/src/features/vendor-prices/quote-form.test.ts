import { QUOTE_DAYS_REFUSAL } from "@ampm/core";

import { setToday } from "../../test/clock";
import { rupees } from "../wedding-budget/wedding-budget.test-utils";
import { checkQuote, draftFromQuote, quoteBody, quoteChanges } from "./quote-form";
import { quoteFixture } from "./vendor-prices.test-utils";

const TODAY = "2026-11-06";

beforeEach(() => setToday(`${TODAY}T06:30:00.000Z`));

describe("writing down a vendor's quote (TW-62, D-332)", () => {
  it("starts with today, and with what is there for one put right", () => {
    expect(draftFromQuote("new")).toMatchObject({ amount: "", receivedOn: TODAY });
    expect(draftFromQuote(quoteFixture())).toEqual({
      amount: "200000",
      receivedOn: "2026-11-03",
      validUntil: "2026-12-31",
      internalNotes: "Without the album.",
    });
  });

  it("needs an amount, a day that has been, and an end that is not before it", () => {
    const draft = draftFromQuote(quoteFixture());
    expect(checkQuote(draft, TODAY)).toEqual({
      amount: undefined,
      receivedOn: undefined,
      validUntil: undefined,
    });
    expect(checkQuote({ ...draft, amount: "" }, TODAY).amount).toBe("Enter the amount");
    expect(checkQuote({ ...draft, receivedOn: "2026-11-07" }, TODAY).receivedOn).toMatch(
      /^It can’t come/,
    );
    expect(checkQuote({ ...draft, validUntil: "2026-11-02" }, TODAY).validUntil).toBe(
      QUOTE_DAYS_REFUSAL,
    );
  });

  it("sends what was written, and only what changed of one put right", () => {
    const draft = draftFromQuote("new");
    expect(quoteBody({ ...draft, amount: "2,10,000", internalNotes: " " })).toEqual({
      amount: rupees(210_000),
      receivedOn: TODAY,
      validUntil: null,
      internalNotes: null,
    });
    const quote = quoteFixture();
    const same = draftFromQuote(quote);
    expect(quoteChanges(same, quote)).toEqual({});
    expect(quoteChanges({ ...same, validUntil: "" }, quote)).toEqual({ validUntil: null });
  });
});
