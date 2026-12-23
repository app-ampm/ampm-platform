import type { BudgetCorrection } from "@ampm/core";

import {
  askChip,
  askWords,
  correctionWords,
  historyEntries,
  promisedWords,
  standingWords,
  verbWords,
} from "./budget-line.format";
import {
  ASK,
  BAND,
  FLOWERS,
  FROM_PROPOSAL,
  HALL,
  LIGHTS,
  PHOTOS,
  PHOTOS_AGREED,
  rupees,
} from "./wedding-budget.test-utils";

const NOW = new Date("2026-11-06T06:30:00.000Z");
const plain = (words: string): string => words.replaceAll("\u00A0", " ");
const standing = (line: typeof HALL) => plain(standingWords(line, NOW));

const CORRECTION: BudgetCorrection = {
  id: "018f0000-0000-7000-8000-0000000b00d1",
  from: rupees(1_000_000),
  to: rupees(950_000),
  reason: "A room fewer",
  by: "Farah Finance",
  at: "2026-11-06T05:30:00.000Z",
};

describe("what to do about a change we said yes to (D-327)", () => {
  it.each([
    ["approved", /^Plan it into the amount here/],
    ["proposed", /^They’re deciding/],
    ["committed", /^A signed contract settles this amount/],
  ] as const)("on a line that is %s", (status, words) => {
    expect(promisedWords({ status })).toMatch(words);
  });
});

describe("where a line stands (TW-37, D-323)", () => {
  it("says what comes next before the family has agreed", () => {
    expect(standing(LIGHTS)).toBe("Give it an amount, and the family can be asked about it.");
    expect(standing(FLOWERS)).toBe("The family hasn’t been asked about it.");
    expect(standing({ ...BAND, status: "draft" })).toBe(
      "They haven’t agreed to ₹2,50,000. Change it, or ask them again.",
    );
  });

  it("says what they are deciding on, and what stands until then", () => {
    expect(standing(BAND)).toBe("They were asked about ₹2,50,000 on 4 Nov, and are deciding.");
    expect(standing({ ...BAND, approved: rupees(200_000) })).toMatch(
      /₹2,00,000 stands until they say yes\.$/,
    );
  });

  it("says which vendors they are choosing between, each at its price (D-332)", () => {
    expect(standing(PHOTOS)).toBe(
      "They’re choosing between Monsoon Frames at ₹3,60,000 and Second Shutter at ₹4,20,000.",
    );
    const one = { ...PHOTOS_AGREED, vendorsAsked: PHOTOS.vendorsAsked.slice(1) };
    expect(standing(one)).toBe(
      "They’re deciding on Second Shutter at ₹4,20,000. ₹3,60,000 stands until they say yes.",
    );
  });

  it("says which vendor's price they agreed to, and how it changes (D-332)", () => {
    expect(standing(PHOTOS_AGREED)).toBe(
      "The family said yes to Monsoon Frames at ₹3,60,000, version 1. That amount is locked.",
    );
    expect(standing({ ...PHOTOS_AGREED, estimate: rupees(400_000) })).toMatch(
      /so share a new price of theirs before it counts\.$/,
    );
  });

  it("says whose yes is behind an approved amount", () => {
    expect(standing(HALL)).toBe("The family said yes to ₹10,00,000. That amount is locked.");
    expect(standing(FROM_PROPOSAL)).toBe(
      "The family accepted ₹48,00,000 with the hotel’s proposal, version 3. That amount is locked.",
    );
  });

  it("says that Finance corrected it, and that a new plan is not agreed yet", () => {
    const corrected = { ...HALL, approved: rupees(950_000), estimate: rupees(950_000) };
    expect(standing(corrected)).toBe(
      "The family said yes to ₹10,00,000. Finance corrected it to ₹9,50,000. That amount is locked.",
    );
    expect(standing({ ...HALL, estimate: rupees(1_200_000) })).toBe(
      "The family said yes to ₹10,00,000. It’s planned at ₹12,00,000 now, so ask them about that before it counts.",
    );
  });
});

describe("what has happened with it", () => {
  it("puts questions and corrections in one list, the newest first", () => {
    const entries = historyEntries({ asks: [ASK], corrections: [CORRECTION] });
    expect(entries.map(({ kind }) => kind)).toEqual(["correction", "ask"]);
    expect(plain(askWords(ASK, NOW))).toBe("Version 1, asked 4 Nov by Ishaan Sethi");
    expect(plain(correctionWords(CORRECTION, NOW))).toBe("By Farah Finance, 6 Nov");
    expect(correctionWords({ ...CORRECTION, by: null }, NOW)).toMatch(/^By someone at AMPM, /);
  });

  it("tells a question AMPM took back from one a newer version replaced", () => {
    const over = { ...ASK, status: "superseded" as const };
    expect(askChip(ASK, NOW).label).toBe("Yes, from Ananya");
    expect(askChip(over, NOW).label).toBe("Replaced");
    expect(askChip({ ...over, decidedAt: null, answers: [] }, NOW).label).toBe("Taken back");
  });
});

describe("what is asked before something is undone", () => {
  it("says what becomes of the line", () => {
    expect(verbWords("take_back", BAND).description).toContain("They still see the line");
    expect(verbWords("take_back", { ...BAND, approved: rupees(200_000) }).description).toContain(
      "the ₹2,00,000 they approved stands",
    );
    expect(verbWords("remove", FLOWERS).title).toBe("Take Flowers off the budget?");
    expect(verbWords("hide", HALL).done).toBe("Only the team sees it now");
  });
});
