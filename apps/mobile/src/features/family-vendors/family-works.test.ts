import type { ClientVendorOption } from "@ampm/core";

import {
  answeredBy,
  DECOR_WORK,
  EVERY_OPTION,
  EVERY_PRICE,
  LUMEN,
  LUMEN_PRICE,
  MARIGOLD,
  MARIGOLD_PRICE,
  OLD_LENS,
  PHOTOGRAPHY_WORK,
  settledPrice,
  SLOW_LIGHT,
} from "./family-vendors.fixtures";
import {
  answerDay,
  cardAfter,
  cardOf,
  comparedOffers,
  familyWorks,
  hasPriceEnded,
  needsReader,
  offersOf,
  priceOn,
} from "./family-works";

/* The vendors a family was sent, taken together by what they are for (CP-26, D-333). */

const NOW = new Date("2026-12-22T06:30:00.000Z");
const worksOf = (options: readonly ClientVendorOption[], prices = EVERY_PRICE.slice()) =>
  familyWorks(offersOf(options, prices));
const only = (options: readonly ClientVendorOption[], prices = EVERY_PRICE.slice()) => {
  const [work] = worksOf(options, prices);
  if (!work) throw new Error("no work");
  return work;
};
const names = (offers: readonly { option: ClientVendorOption }[]) =>
  offers.map(({ option }) => option.vendor.name);

describe("familyWorks", () => {
  it("takes together those sent for the same work, what is left to choose first", () => {
    const works = worksOf([MARIGOLD, LUMEN, SLOW_LIGHT, OLD_LENS]);
    expect(works.map(({ key, standing }) => [key, standing])).toEqual([
      [PHOTOGRAPHY_WORK, "choose"],
      [DECOR_WORK, "settled"],
    ]);
    expect(names(works[0]?.open ?? [])).toEqual([
      "Lumen and Lace",
      "Slow Light Studio",
      "Old Lens",
    ]);
    expect(works[1]?.chosen?.option.id).toBe(MARIGOLD.id);
  });

  it("puts the shortlist before the others of the same work", () => {
    const { open } = only([LUMEN, answeredBy(OLD_LENS, "shortlisted")]);
    expect(names(open)).toEqual(["Old Lens", "Lumen and Lace"]);
  });

  it("keeps the same work at two functions apart", () => {
    const elsewhere = { ...LUMEN, function: MARIGOLD.function };
    expect(worksOf([elsewhere, SLOW_LIGHT])).toHaveLength(2);
  });

  it("leaves out those AMPM took back, and a work nobody else was sent for", () => {
    expect(worksOf([{ ...LUMEN, standing: "withdrawn" }])).toEqual([]);
    expect(only([{ ...LUMEN, standing: "withdrawn" }, OLD_LENS]).open).toHaveLength(1);
  });

  it("is looking again once they said no to everybody", () => {
    const work = only([answeredBy(LUMEN, "declined"), answeredBy(OLD_LENS, "declined")]);
    expect(work.standing).toBe("looking");
    expect(names(work.declined)).toEqual(["Lumen and Lace", "Old Lens"]);
  });

  it("asks for the price of the one they chose, and is settled once it is agreed", () => {
    const chosen = answeredBy(LUMEN, "selected");
    expect(only([chosen], [LUMEN_PRICE]).standing).toBe("price");
    expect(only([chosen], [settledPrice(LUMEN_PRICE, "accepted")]).standing).toBe("settled");
    expect(only([chosen], []).standing).toBe("settled");
  });

  it("puts the work with the soonest day first", () => {
    const decor = { ...MARIGOLD, standing: "open", canDecide: true } as const;
    const later = { ...MARIGOLD_PRICE, standing: "waiting" } as const;
    const works = worksOf(
      [decor, LUMEN],
      [{ ...later, approval: { ...later.approval, answerBy: "2027-01-04" } }, LUMEN_PRICE],
    );
    expect(works.map(answerDay)).toEqual(["2026-12-29", "2027-01-04"]);
    expect(works[0]?.key).toBe(PHOTOGRAPHY_WORK);
    expect(worksOf([SLOW_LIGHT]).map(answerDay)).toEqual([null]);
  });
});

describe("needsReader", () => {
  it("is what the reader can choose, or a price they can agree", () => {
    const chosen = answeredBy(LUMEN, "selected");
    expect(needsReader(only([LUMEN]))).toBe(true);
    expect(needsReader(only([chosen], [LUMEN_PRICE]))).toBe(true);
    expect(needsReader(only([MARIGOLD]))).toBe(false);
  });

  it("is nothing for somebody who only looks", () => {
    expect(needsReader(only([{ ...LUMEN, canDecide: false }]))).toBe(false);
    const approval = { ...LUMEN_PRICE.approval, canDecide: false };
    expect(needsReader(only([answeredBy(LUMEN, "selected")], [{ ...LUMEN_PRICE, approval }]))).toBe(
      false,
    );
  });
});

describe("the price of one", () => {
  it("is the one that waits or was agreed, never one that was refused", () => {
    const refused = settledPrice(LUMEN_PRICE, "changes_asked");
    const [offer] = offersOf([LUMEN], [refused]);
    expect(offer && priceOn(offer)).toBeNull();
    const [both] = offersOf([LUMEN], [{ ...LUMEN_PRICE, versionNumber: 2 }, refused]);
    expect(both && priceOn(both)?.versionNumber).toBe(2);
  });

  it("is over the day after its last, while it waits", () => {
    const until = (validUntil: string) => ({ ...LUMEN_PRICE, validUntil });
    expect(hasPriceEnded(until("2026-12-21"), NOW)).toBe(true);
    expect(hasPriceEnded(until("2026-12-22"), NOW)).toBe(false);
    expect(hasPriceEnded(LUMEN_PRICE, NOW)).toBe(false);
    expect(hasPriceEnded({ ...until("2026-12-21"), standing: "accepted" }, NOW)).toBe(false);
  });
});

describe("what a phone and the page to choose on show", () => {
  const [first, second, third] = offersOf(EVERY_OPTION.slice(0, 3), []);
  if (!first || !second || !third) throw new Error("three photographers");

  it("compares everybody until two are on the shortlist, then those two", () => {
    const one = only([answeredBy(LUMEN, "shortlisted"), SLOW_LIGHT, OLD_LENS]);
    expect(comparedOffers(one)).toHaveLength(3);
    const two = only([
      answeredBy(LUMEN, "shortlisted"),
      SLOW_LIGHT,
      answeredBy(OLD_LENS, "shortlisted"),
    ]);
    expect(names(comparedOffers(two))).toEqual(["Lumen and Lace", "Old Lens"]);
  });

  it("opens on the last looked at, else the first not on the shortlist", () => {
    const work = only([answeredBy(LUMEN, "shortlisted"), SLOW_LIGHT, OLD_LENS]);
    expect(cardOf(work, OLD_LENS.id)?.option.id).toBe(OLD_LENS.id);
    expect(cardOf(work, "")?.option.id).toBe(SLOW_LIGHT.id);
    expect(cardOf({ open: [] }, "")).toBeUndefined();
  });

  it("goes on to the next one not on the shortlist, round to the first, until none is left", () => {
    expect(cardAfter({ open: [first, second, third] }, first)).toBe(second);
    expect(cardAfter({ open: [first, second, third] }, third)).toBe(first);
    const [kept] = offersOf([answeredBy(LUMEN, "shortlisted")], []);
    expect(kept && cardAfter({ open: [kept, second] }, second)).toBeUndefined();
  });
});
