import { changesTitle, changeWords, looksWords, madeWords, yourLook } from "./changes.format";
import { changeFixture, FACTS } from "./changes.test-utils";

const NOW = new Date("2026-11-06T06:30:00.000Z");

describe("a wedding's large changes in words (D-327)", () => {
  it.each([
    [
      FACTS.dates,
      "The wedding has new dates",
      "12 to 14 February 2027 before, 19 to 21 February 2027 now",
    ],
    [FACTS.hotel, "The main hotel changed", "It was The lake lawn. Another is still to be chosen."],
    [FACTS.day, "Sangeet has a new day", "12 Feb before, 13 Feb now"],
    [FACTS.place, "Sangeet has a new place", "It was The lake lawn. Now it’s The Durbar Hall."],
    [FACTS.line, "Flowers went up by 12%", "₹5,00,000 before, ₹5,60,000 now"],
    [FACTS.total, "The whole budget went down by 6%", "₹20,00,000 before, ₹18,80,000 now"],
    [FACTS.request, "We said yes to “Twenty more guests”", "₹70,000 more on Flowers"],
  ])("says what changed, from what to what: %#", (what, title, detail) => {
    expect(changeWords(what, NOW)).toEqual({ title, detail });
  });

  it("says no percentage of nothing", () => {
    const fromNothing = { ...FACTS.line, before: { minor: 0, currency: "INR" as const } };
    expect(changeWords(fromNothing, NOW).title).toBe("Flowers went up");
  });

  it("counts them, and says who made one", () => {
    expect([1, 3].map(changesTitle)).toEqual(["One change to look at", "Three changes to look at"]);
    expect(madeWords(changeFixture(FACTS.dates), NOW)).toBe("By Eva Admin, 5 Nov");
  });

  it("names who has still to look only when the reader may open every task", () => {
    const change = changeFixture(FACTS.dates);
    expect(looksWords(change)).toBe("Still to look: you and Zoya Creative");
    expect(looksWords({ ...change, asked: 5, waiting: 3 })).toBe(
      "Three of five people have still to look",
    );
    expect(looksWords({ ...change, asked: 1, waiting: 1, reviews: [] })).toBe(
      "One of one person has still to look",
    );
  });

  it("knows the reader's own look until it is done", () => {
    const change = changeFixture(FACTS.dates);
    expect(yourLook(change)?.isYours).toBe(true);
    const done = change.reviews.map((review) => ({ ...review, status: "completed" as const }));
    expect(yourLook({ reviews: done })).toBeUndefined();
  });
});
