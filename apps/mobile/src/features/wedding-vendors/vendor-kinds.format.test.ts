import { AGREED, DRAFT, TO_CHANGE, WITH_THEM } from "../vendor-prices/vendor-prices.test-utils";
import {
  chosenSteps,
  kindStanding,
  kindTitle,
  offeredWords,
  optionLine,
} from "./vendor-kinds.format";
import {
  CHOSEN,
  NOT_SENT,
  optionFixture,
  TURNED_DOWN,
  WAITING,
} from "./wedding-vendors.test-utils";

const NOW = new Date("2026-11-06T06:30:00.000Z");
const PHOTOGRAPHY = CHOSEN.category;
const LISTED = { ...WAITING, status: "shortlisted" } as const;
const labelsOf = (steps: ReturnType<typeof chosenSteps>) =>
  steps.map(({ label, state }) => `${label} (${state})`);

describe("how far a kind of work is (AVendors)", () => {
  it.each([
    ["one chosen, whatever else was offered", [WAITING, CHOSEN], "Chosen"],
    ["one under contract", [{ ...CHOSEN, status: "contracted" } as const], "Contract signed"],
    ["two chosen, for two functions", [CHOSEN, { ...CHOSEN, id: "2" }], "Two chosen"],
    ["one of them liked", [LISTED, WAITING], "On their shortlist"],
    ["two they have", [WAITING, { ...WAITING, id: "3" }], "Two with the family"],
    ["none they have", [NOT_SENT], "Not sent yet"],
  ])("with %s", (_what, options, words) => {
    expect(kindStanding({ options })).toBe(words);
  });

  it("says how many of its vendors the family has", () => {
    const fresh = optionFixture({ id: "4" });
    expect(kindTitle({ category: PHOTOGRAPHY, options: [CHOSEN, WAITING] })).toBe(
      "Photography, two options sent",
    );
    expect(kindTitle({ category: PHOTOGRAPHY, options: [CHOSEN, WAITING, fresh] })).toBe(
      "Photography, two of three options sent",
    );
    expect(kindTitle({ category: PHOTOGRAPHY, options: [fresh] })).toBe(
      "Photography, one option not sent yet",
    );
  });
});

describe("how far the chosen one is", () => {
  const options = [CHOSEN, WAITING];

  it.each([
    [undefined, "A price for the family (upcoming)"],
    [DRAFT, "Price not with the family (current)"],
    [WITH_THEM, "Price with the family (current)"],
    [TO_CHANGE, "They asked to change the price (current)"],
    [AGREED, "Price agreed (done)"],
  ])("has its price in its place, %#", (version, words) => {
    expect(labelsOf(chosenSteps({ chosen: CHOSEN, options, price: { version } }, NOW))).toEqual([
      "Options sent (done)",
      "Chosen on 5 November (done)",
      words,
      "Contract signed (upcoming)",
    ]);
  });

  it("says nothing of a price to somebody who reads none", () => {
    const chosen = { ...CHOSEN, status: "completed" } as const;
    expect(labelsOf(chosenSteps({ chosen, options: [chosen] }, NOW))).toEqual([
      "Shown to the family (done)",
      "Chosen on 5 November (done)",
      "Contract signed (done)",
      "Finished (done)",
    ]);
  });
});

describe("one vendor beside the others (AOfferEdit)", () => {
  it("says what it is offered for, on its day, and where it is from", () => {
    expect(optionLine(WAITING, NOW)).toBe("Photography. Sangeet, 13 February. Jaipur");
    expect(optionLine(CHOSEN, NOW)).toBe("Photography. The whole wedding. Udaipur");
  });

  it("says whom the family chose, and over whom", () => {
    expect(offeredWords(WAITING, [CHOSEN, WAITING, NOT_SENT], NOW)).toEqual({
      title: "Two are offered",
      text: "They chose Monsoon Frames on 5 November, over Second Shutter.",
    });
  });

  it("says when they have not chosen, or have none of them", () => {
    const other = { ...WAITING, id: "5", vendor: { ...WAITING.vendor, name: "Lake Light" } };
    expect(offeredWords(WAITING, [WAITING, other], NOW)?.text).toBe(
      "Second Shutter and Lake Light. They haven’t chosen yet.",
    );
    const both = [WAITING, other].map((option) => ({ ...option, presentedAt: null }));
    expect(offeredWords(WAITING, both, NOW)?.text).toMatch(/The family has none of them yet\.$/);
  });

  it("is nothing for the only one, nor for those that are gone", () => {
    expect(offeredWords(NOT_SENT, [NOT_SENT, TURNED_DOWN, WAITING], NOW)).toBeNull();
  });
});
