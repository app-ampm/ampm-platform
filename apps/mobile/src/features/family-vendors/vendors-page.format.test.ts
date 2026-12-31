import type { ClientVendorOption, ClientVendorProposal } from "@ampm/core";

import {
  answeredBy,
  LUMEN,
  LUMEN_PRICE,
  MARIGOLD,
  MARIGOLD_PRICE,
  OLD_LENS,
  SLOW_LIGHT,
} from "./family-vendors.fixtures";
import { familyWorks, offersOf } from "./family-works";
import { chooseLine, noneWords, workChip } from "./vendors-page.format";

/* What stands over and under the vendors to choose from (AVendors2). */

const NOW = new Date("2026-12-22T06:30:00.000Z");
const only = (
  options: readonly ClientVendorOption[],
  prices: readonly ClientVendorProposal[] = [LUMEN_PRICE, MARIGOLD_PRICE],
) => {
  const [work] = familyWorks(offersOf(options, prices));
  if (!work) throw new Error("no work");
  return work;
};
const lineOf = (...args: Parameters<typeof only>) =>
  chooseLine(only(...args), NOW).replaceAll("\u00A0", " ");

describe("a kind of work on its chip", () => {
  it.each([
    [[LUMEN, SLOW_LIGHT], "Photography, 2 to choose from"],
    [[LUMEN], "Photography, 1 to look at"],
    [[answeredBy(LUMEN, "selected")], "Photography, price to agree"],
    [[MARIGOLD], "Décor, chosen"],
    [[{ ...MARIGOLD, standing: "booked" } as const], "Décor, booked"],
    [[answeredBy(LUMEN, "declined")], "Photography, we’re looking again"],
  ])("says where it stands", (options, words) => {
    const work = only(options);
    expect(workChip(work, [work])).toBe(words);
  });
});

describe("the line under the question", () => {
  it("says how many, what for and by when", () => {
    expect(lineOf([LUMEN, SLOW_LIGHT, OLD_LENS])).toBe(
      "Three for the whole wedding. See their work, then choose one by 29 December. Everything goes through us.",
    );
  });

  it("names the function and its day, and no day to answer by where none is asked", () => {
    const open = { ...MARIGOLD, standing: "open", canDecide: true } as const;
    expect(lineOf([open], [])).toBe(
      "One for Sangeet, 13 February. See their work, then choose. Everything goes through us.",
    );
  });

  it("says that the day is behind them", () => {
    const approval = { ...LUMEN_PRICE.approval, answerBy: "2026-12-20" };
    expect(lineOf([LUMEN, SLOW_LIGHT], [{ ...LUMEN_PRICE, approval }])).toBe(
      "Two for the whole wedding. See their work, then choose one. Your answer was due 20 December. Everything goes through us.",
    );
  });

  it("asks nothing of somebody who only looks", () => {
    expect(lineOf([{ ...LUMEN, canDecide: false }])).toBe(
      "One for the whole wedding. Everything goes through us.",
    );
  });
});

describe("saying that none of them suits", () => {
  it.each([
    [[LUMEN], "This one doesn’t feel right?", /^That says no to them\./],
    [[LUMEN, SLOW_LIGHT], "None of these feels right?", /^That says no to both\./],
    [[LUMEN, SLOW_LIGHT, OLD_LENS], "None of these feels right?", /^That says no to all three\./],
  ])("says to whom it says no", (options, title, text) => {
    const words = noneWords(only(options));
    expect(words.title).toBe(title);
    expect(words.text).toMatch(text);
  });
});
