import { NOT_SENT, WAITING } from "../wedding-vendors/wedding-vendors.test-utils";
import {
  agreedVersion,
  costFacts,
  costWords,
  figuresSummary,
  quoteChip,
  quoteDays,
  quoteName,
  versionChip,
  versionName,
  versionStanding,
  versionThatCounts,
} from "./vendor-prices.format";
import {
  AGREED,
  DRAFT,
  EARLIER_QUOTE,
  quoteFixture,
  SECOND_DRAFT,
  TO_CHANGE,
  versionFixture,
  WITH_THEM,
  withoutCost,
} from "./vendor-prices.test-utils";

const NOW = new Date("2026-11-06T06:30:00.000Z");
const plain = (words: string | null): string | undefined => words?.replaceAll("\u00A0", " ");
const standing = (...versions: Parameters<typeof versionStanding>[0]) =>
  plain(versionStanding(versions, WAITING, NOW));

describe("which version's price counts (AC-09.2)", () => {
  it("is the one they agreed to, whatever was written after it", () => {
    expect(versionThatCounts([SECOND_DRAFT, AGREED])).toBe(AGREED);
    expect(agreedVersion([SECOND_DRAFT, AGREED])).toBe(AGREED);
  });

  it("is the one they are deciding on, then the newest", () => {
    expect(versionThatCounts([SECOND_DRAFT, WITH_THEM])).toBe(WITH_THEM);
    expect(versionThatCounts([SECOND_DRAFT, TO_CHANGE])).toBe(SECOND_DRAFT);
    expect(versionThatCounts([])).toBeUndefined();
  });
});

describe("where a version stands", () => {
  it("says what a draft waits for", () => {
    expect(standing(DRAFT)).toBe("Only the team sees this. Share it once it’s right.");
    expect(versionStanding([DRAFT], NOT_SENT, NOW)).toBe(
      "Only the team sees this. Send Copper Pot to the family first, then share the price.",
    );
  });

  it("says since when they have it, and what they said", () => {
    expect(standing(WITH_THEM)).toBe(
      "The family has had it since 4 November, and hasn’t answered yet.",
    );
    expect(standing(TO_CHANGE)).toBe("Rhea Sharma asked for changes on 5 November.");
    expect(standing(AGREED)).toBe("Rhea Sharma said yes on 5 November. The price is locked.");
    expect(standing({ ...AGREED, status: "declined" })).toBe("Rhea Sharma said no on 5 November.");
  });

  it("says why one is over without a yes or a no", () => {
    expect(standing({ ...WITH_THEM, status: "superseded" })).toBe(
      "Another price took its place before they answered.",
    );
    expect(standing({ ...AGREED, status: "superseded" })).toBe(
      "Rhea Sharma answered on 5 November, and another price took its place.",
    );
    expect(standing({ ...WITH_THEM, status: "withdrawn" })).toMatch(/^Taken back/);
  });

  it("keeps the agreed price in sight while another is on its way", () => {
    expect(standing(SECOND_DRAFT, AGREED)).toMatch(
      /They said yes to ₹2,50,000, version 1, and that stands until they say yes to another\.$/,
    );
  });

  it("has a chip for each, and a name for an earlier one", () => {
    expect(versionChip(WITH_THEM)).toEqual({ label: "With the family", tone: "warning" });
    expect(versionChip(AGREED)).toEqual({ label: "Agreed", tone: "success" });
    expect(plain(versionName(AGREED))).toBe("Version 1, ₹2,50,000");
  });
});

describe("what it costs AMPM", () => {
  it("is said to those who may know it, and to nobody else", () => {
    expect(plain(costWords(DRAFT))).toBe("Our cost ₹2,00,000, 20% margin");
    expect(costWords(versionFixture({ cost: null }))).toBe("No cost on it yet");
    expect(costWords(withoutCost(DRAFT))).toBeNull();
  });

  it("stands in rows beside the price, and there are none for anybody else", () => {
    const facts = costFacts(DRAFT);
    expect([facts?.cost, facts?.margin].map((words) => plain(words ?? null))).toEqual([
      "₹2,00,000",
      "₹50,000, 20%",
    ]);
    expect(costFacts(versionFixture({ cost: null }))).toMatchObject({ margin: null });
    expect(costFacts(withoutCost(DRAFT))).toBeNull();
    expect(costFacts(undefined)).toBeNull();
  });

  it("goes into what a screen reader says of a row", () => {
    const quote = quoteFixture();
    expect(plain(figuresSummary({ version: DRAFT, quote }))).toBe(
      "client pays ₹2,50,000, Draft, their quote ₹2,00,000, 20% margin",
    );
    expect(plain(figuresSummary({ version: withoutCost(DRAFT), quote: undefined }))).toBe(
      "client pays ₹2,50,000, Draft",
    );
    expect(figuresSummary({ version: undefined, quote: undefined })).toBeNull();
  });
});

describe("a vendor's quote (TW-62)", () => {
  it("says when it came and how long it is good for", () => {
    expect(quoteDays(quoteFixture(), NOW)).toBe("Came 3 November, good until 31 December");
    expect(quoteDays(EARLIER_QUOTE, NOW)).toBe("Came 28 October");
  });

  it("says which can still be counted on", () => {
    const labels = (["current", "ended", "replaced"] as const).map(
      (at) => quoteChip({ standing: at }).label,
    );
    expect(labels).toEqual(["Latest", "No longer good", "Earlier"]);
    expect(plain(quoteName(quoteFixture()))).toBe("₹2,00,000, version 2");
  });
});
