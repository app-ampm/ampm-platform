import { rupees } from "../wedding-budget/wedding-budget.test-utils";
import { WAITING } from "../wedding-vendors/wedding-vendors.test-utils";
import {
  checkPrice,
  draftFromTarget,
  marginOf,
  NO_QUOTE,
  priceBody,
  priceChanges,
  withQuote,
  type PriceTarget,
} from "./price-form";
import {
  DRAFT,
  EARLIER_QUOTE,
  quoteFixture,
  TO_CHANGE,
  versionFixture,
  withoutCost,
} from "./vendor-prices.test-utils";

const NOW = new Date("2026-11-06T06:30:00.000Z");
const LATEST = quoteFixture();
const targetOf = (over: Partial<PriceTarget> = {}): PriceTarget => ({
  option: WAITING,
  version: undefined,
  isNew: true,
  quotes: [],
  ...over,
});

describe("what a price starts from (TW-39, D-332)", () => {
  it("is the kind of work and the vendor's newest quote, for the first one", () => {
    const quotes = [LATEST, EARLIER_QUOTE];
    expect(draftFromTarget(targetOf({ quotes }))).toMatchObject({
      title: "Photography",
      amount: "",
      quoteId: LATEST.id,
      cost: "200000",
    });
  });

  it("is the version before it, with a quote that came since and without its last day", () => {
    const version = versionFixture({
      validUntil: "2026-12-01",
      quote: { id: EARLIER_QUOTE.id, versionNumber: 1 },
      cost: rupees(240_000),
    });
    const next = draftFromTarget(targetOf({ version, quotes: [LATEST, EARLIER_QUOTE] }));
    expect(next).toMatchObject({
      amount: "250000",
      inclusions: "Two photographers\nAn album",
      validUntil: "",
      quoteId: LATEST.id,
      cost: "200000",
    });
  });

  it("keeps the cost written by hand while no newer quote came", () => {
    const version = versionFixture({ cost: rupees(190_000) });
    expect(draftFromTarget(targetOf({ version, quotes: [LATEST] })).cost).toBe("190000");
  });

  it("takes no quote that is past its last day", () => {
    const ended = { ...LATEST, standing: "ended" } as const;
    expect(draftFromTarget(targetOf({ quotes: [ended] }))).toMatchObject({
      quoteId: NO_QUOTE,
      cost: "",
    });
  });

  it("is what a draft says, for one that is changed", () => {
    const version = versionFixture({ validUntil: "2026-12-01", quote: null });
    const same = draftFromTarget(targetOf({ version, isNew: false, quotes: [LATEST] }));
    expect(same).toMatchObject({ validUntil: "2026-12-01", quoteId: NO_QUOTE, cost: "200000" });
  });
});

describe("what is wrong with it", () => {
  const draft = draftFromTarget(targetOf({ version: DRAFT, isNew: false }));
  const faultsOf = (over: Partial<typeof draft>) => checkPrice({ ...draft, ...over }, NOW);

  it("is nothing when it says what for and how much", () => {
    expect(Object.values(faultsOf({})).every((fault) => fault === undefined)).toBe(true);
  });

  it("is an empty name or price, a cost that is no amount, a day gone by", () => {
    const faults = faultsOf({ title: " ", amount: "", cost: "lots", validUntil: "2026-11-05" });
    expect(faults.title).toBe("Say what it is for");
    expect(faults.amount).toBeDefined();
    expect(faults.cost).toBeDefined();
    expect(faults.validUntil).toBe("That day has already passed");
  });

  it("is a list too long to read", () => {
    const many = Array.from({ length: 31 }, (_, index) => `Thing ${index}`).join("\n");
    expect(faultsOf({ inclusions: many }).inclusions).toBe("Keep to 30, one on each line");
    expect(faultsOf({ inclusions: "a".repeat(301) }).inclusions).toMatch(/^At most 300/);
  });
});

describe("what is sent", () => {
  it("has each thing in the price once, trimmed, and amounts in paise", () => {
    const draft = {
      ...draftFromTarget(targetOf({ quotes: [LATEST] })),
      amount: "2,50,000",
      inclusions: "One photographer\n\n  An album  ",
    };
    expect(priceBody(draft, WAITING.id, true)).toEqual({
      optionId: WAITING.id,
      title: "Photography",
      description: null,
      inclusions: ["One photographer", "An album"],
      amount: rupees(250_000),
      validUntil: null,
      cost: rupees(200_000),
      quoteId: LATEST.id,
    });
  });

  it("leaves the cost and the quote out for someone who may not set them", () => {
    const body = priceBody(draftFromTarget(targetOf({ quotes: [LATEST] })), WAITING.id, false);
    expect(body).not.toHaveProperty("cost");
    expect(body).not.toHaveProperty("quoteId");
  });

  it("is only what changed, for a draft", () => {
    const target = targetOf({ version: withoutCost(TO_CHANGE), isNew: false });
    const draft = draftFromTarget(target);
    expect(priceChanges(draft, target, false)).toEqual({});
    expect(priceChanges({ ...draft, amount: "245000", cost: "1" }, target, false)).toEqual({
      amount: rupees(245_000),
    });
  });
});

describe("what it would leave AMPM", () => {
  it("is known once both amounts are there", () => {
    expect(marginOf({ amount: "250000", cost: "200000" })).toBe(20);
    expect(marginOf({ amount: "250000", cost: "" })).toBeNull();
  });

  it("follows the quote that is chosen, and stays when none is", () => {
    expect(withQuote(LATEST.id, [LATEST])).toEqual({ quoteId: LATEST.id, cost: "200000" });
    expect(withQuote(NO_QUOTE, [LATEST])).toEqual({ quoteId: NO_QUOTE });
  });
});
