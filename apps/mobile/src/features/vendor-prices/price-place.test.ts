import {
  CHOSEN,
  FOR_SANGEET,
  NOT_SENT,
  optionFixture,
  WAITING,
} from "../wedding-vendors/wedding-vendors.test-utils";
import { likelyPlace, placeHelp, placeOf, placeOptions, type PlaceFor } from "./price-place";
import {
  DRAFT,
  LINE,
  PHOTOS_CATEGORY,
  PLACES,
  versionFixture,
  WITH_THEM,
} from "./vendor-prices.test-utils";

const ON_LINE = `line:${LINE.id}`;
const DECIDING = `line:${PLACES.lines[1]?.id}`;
const NEW_LINE = `category:${PHOTOS_CATEGORY.id}`;
const placeFor = (over: Partial<PlaceFor> = {}): PlaceFor => ({
  option: WAITING,
  options: [WAITING, CHOSEN, NOT_SENT],
  versions: [DRAFT],
  ...over,
});

describe("where a vendor's price can go (D-332)", () => {
  it("is on a line no other vendor was agreed for, or a new one in each category", () => {
    const labels = placeOptions(PLACES, { option: WAITING }).map(({ label }) => label);
    expect(labels).toEqual([
      "Photography for the sangeet",
      "Band and sound",
      "A new line in Photography",
      "A new line in Other",
    ]);
  });

  it("keeps the line this vendor's own price was agreed on", () => {
    const [line] = PLACES.lines;
    const agreedWith = { optionId: WAITING.id, vendorName: WAITING.vendor.name };
    const places = { ...PLACES, lines: line ? [{ ...line, agreedWith }] : [] };
    expect(placeOptions(places, { option: WAITING })[0]).toMatchObject({
      value: ON_LINE,
      description: "Photography. The price they agreed to is on it",
    });
    expect(placeOptions(places, { option: CHOSEN })[0]?.value).toBe(NEW_LINE);
  });
});

describe("where it most likely goes", () => {
  it("is where this vendor's last one was", () => {
    expect(likelyPlace(PLACES, placeFor({ versions: [DRAFT, WITH_THEM] }))).toBe(ON_LINE);
  });

  it("is where another vendor's price for the same work waits", () => {
    const rival = optionFixture({ function: FOR_SANGEET });
    const theirs = { ...WITH_THEM, optionId: rival.id };
    const of = { options: [WAITING, rival], versions: [theirs, DRAFT] };
    expect(likelyPlace(PLACES, placeFor(of))).toBe(ON_LINE);
    // For all of the wedding is other work than for the sangeet.
    const whole = { ...of, options: [WAITING, { ...rival, function: null }] };
    expect(likelyPlace(PLACES, placeFor(whole))).toBe(NEW_LINE);
  });

  it("is a new line in the category of the same name, or for the person to choose", () => {
    expect(likelyPlace(PLACES, placeFor())).toBe(NEW_LINE);
    expect(likelyPlace(PLACES, placeFor({ option: NOT_SENT }))).toBeNull();
  });

  it("is not a line that went to another vendor since", () => {
    const gone = versionFixture({
      status: "superseded",
      budgetLine: { id: PLACES.lines[2]?.id ?? "", title: "Dinner for the sangeet" },
    });
    expect(likelyPlace(PLACES, placeFor({ versions: [DRAFT, gone] }))).toBe(NEW_LINE);
  });
});

describe("what a place means", () => {
  it("is sent as a line, or as the category of a new one", () => {
    expect(placeOf(ON_LINE)).toEqual({ lineId: LINE.id });
    expect(placeOf(NEW_LINE)).toEqual({ categoryId: PHOTOS_CATEGORY.id });
  });

  it("is said under the field", () => {
    const help = (key: string | null, of = placeFor()) => placeHelp(PLACES, key, of);
    expect(help(ON_LINE)).toBe("Their yes writes this price on it");
    expect(help(DECIDING)).toMatch(/^They’re deciding on another/);
    expect(help(NEW_LINE)).toBe("The family sees the new line once they say yes");
    expect(help(null)).toBeUndefined();
  });

  it("never calls this vendor's own price before another vendor", () => {
    const budgetLine = { id: PLACES.lines[1]?.id ?? "", title: "Band and sound" };
    const before = { ...WITH_THEM, optionId: WAITING.id, budgetLine };
    const rival = { ...before, optionId: CHOSEN.id };
    const help = (versions: PlaceFor["versions"]) =>
      placeHelp(PLACES, DECIDING, placeFor({ versions }));
    expect(help([DRAFT, before])).toBe("Their yes writes this price on it");
    expect(help([DRAFT, before, rival])).toMatch(/^They’re deciding on another/);
  });
});
