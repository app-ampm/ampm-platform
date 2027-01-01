import type { ClientBudgetLine } from "@ampm/core";

import {
  answeredAsks,
  familyStanding,
  lineAbout,
  lineAmountWords,
  lineFigures,
  standsUntil,
  waitingAsk,
} from "./family-budget.format";
import { AGREED, ASKED, FLOWERS_ASK, PLANNED } from "./family-budget.fixtures";

const NOW = new Date("2026-12-22T06:30:00.000Z");
const standing = (found: ClientBudgetLine) => familyStanding(found, NOW).replaceAll("\u00A0", " ");
const settledAs = (status: "rejected" | "superseded", decidedAt: string | null) => ({
  ...PLANNED,
  asks: [{ description: null, approval: { ...FLOWERS_ASK, status, decidedAt } }],
});
const NO = settledAs("rejected", "2026-12-21T06:30:00.000Z");
const TAKEN_BACK = settledAs("superseded", null);

describe("what a family reads about a line of their budget (D-323)", () => {
  it("says what it is sorted under and for", () => {
    expect(lineAbout(ASKED.line)).toBe("Décor. Sangeet");
    expect(lineAbout({ ...ASKED.line, function: null })).toBe("Décor. The whole wedding");
  });

  it("says how an agreed amount came to be agreed", () => {
    expect(standing(AGREED)).toBe("You said yes to this. We’ll ask you before it changes.");
    expect(standing({ ...AGREED, asks: [] })).toBe(
      "You agreed this when you accepted the hotel’s proposal.",
    );
    const lower = { minor: 20_000_000, currency: "INR" as const };
    expect(standing({ ...AGREED, line: { ...AGREED.line, approved: lower } })).toBe(
      "You said yes to ₹2,40,000. We’ve put the amount right since.",
    );
  });

  it("names the vendor whose price they said yes to (D-344)", () => {
    const amount = AGREED.line.approved ?? { minor: 0, currency: "INR" as const };
    const vendorPrice = { vendorName: "Genda Phool Florals", amount };
    expect(standing({ ...AGREED, asks: [], vendorPrice })).toBe(
      "You said yes to this price from Genda Phool Florals. We’ll ask you before it changes.",
    );
    const lower = { minor: 20_000_000, currency: "INR" as const };
    expect(standing({ ...AGREED, vendorPrice, line: { ...AGREED.line, approved: lower } })).toBe(
      "You said yes to ₹2,40,000. We’ve put the amount right since.",
    );
  });

  it("says what happens next while nothing is agreed", () => {
    expect(standing(PLANNED)).toMatch(/^This is what we’ve planned\./);
    expect(standing({ ...PLANNED, line: { ...PLANNED.line, estimate: null } })).toMatch(
      /^We’re still working out/,
    );
    expect(standing(NO)).toBe(
      "You answered on 21 December. We’re looking at it again, and will come back to you.",
    );
    // AMPM took the question back before they answered: they answered nothing.
    expect(standing(TAKEN_BACK)).toMatch(/^This is what we’ve planned\./);
  });

  it("says no more than that they will be asked, where AMPM keeps its plan to itself (R7)", () => {
    const line = { ...PLANNED.line, estimate: null };
    expect(standing({ ...PLANNED, line, showsPlanned: false })).toBe(
      "We’ll ask you once there’s an amount to agree on.",
    );
    expect(lineAmountWords(line, false)).toBe("Nothing approved yet");
  });

  it("says what a line comes to in the list", () => {
    const more = { minor: 30_000_000, currency: "INR" as const };
    const words = [
      PLANNED.line,
      { ...PLANNED.line, estimate: null },
      ASKED.line,
      AGREED.line,
      { ...AGREED.line, estimate: more },
      { ...AGREED.line, estimate: more, waitingApprovalId: FLOWERS_ASK.id },
    ].map((line) => lineAmountWords(line, true));
    expect(words).toEqual([
      "₹2,40,000 planned",
      "No amount yet",
      "₹2,40,000",
      "₹2,40,000 approved",
      "₹2,40,000 approved, of ₹3,00,000 planned",
      "₹2,40,000 approved, now ₹3,00,000",
    ]);
  });

  it("says what is planned, approved and open of one line, on a row each", () => {
    const rows = (found: ClientBudgetLine) =>
      lineFigures(found).map(({ label, value }) => `${label} ${value}`);
    const more = { minor: 30_000_000, currency: "INR" as const };
    expect(rows(PLANNED)).toEqual(["Planned ₹2,40,000", "Approved Not yet"]);
    expect(rows({ ...AGREED, line: { ...AGREED.line, estimate: more } })).toEqual([
      "Planned ₹3,00,000",
      "Approved ₹2,40,000",
      "Not decided ₹60,000",
    ]);
    const hidden = { ...AGREED, showsPlanned: false, line: { ...AGREED.line, estimate: null } };
    expect(rows(hidden)).toEqual(["Approved ₹2,40,000"]);
  });

  it("knows the question that waits, those they answered, and what stands meanwhile", () => {
    expect(waitingAsk(ASKED)?.approval.id).toBe(FLOWERS_ASK.id);
    expect(waitingAsk(AGREED)).toBeUndefined();
    expect([ASKED, NO, TAKEN_BACK].map((found) => answeredAsks(found).length)).toEqual([0, 1, 0]);
    expect(standsUntil(ASKED.line)).toBeNull();
    expect(standsUntil(AGREED.line)).toBe(
      "You approved ₹2,40,000 before. That stands unless you say yes to this.",
    );
  });
});
