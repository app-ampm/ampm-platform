import { describe, expect, it } from "vitest";

import {
  askedLine,
  askedShift,
  costStanding,
  isLargeAsk,
  needsSuperAdmin,
  reaches,
  shiftPercent,
} from "./large-change";
import type { BudgetLineInternalView } from "./schemas/budget";
import { largeChangesPolicy } from "./schemas/large-changes";

const inr = (minor: number) => ({ minor, currency: "INR" as const });
const shift = (change: number, base: number) => ({ change: inr(change), base: inr(base) });
const LIMITS = largeChangesPolicy.parse({});

describe("large money changes", () => {
  it("AC-25.2: counts six percent against a limit of five and not against ten, up or down", () => {
    expect(reaches(shift(6_00, 100_00), 5)).toBe(true);
    expect(reaches(shift(-6_00, 100_00), 5)).toBe(true);
    expect(reaches(shift(6_00, 100_00), 10)).toBe(false);
  });

  it("counts the limit itself, to the paisa, and never no change at all", () => {
    expect(reaches(shift(10_00, 100_00), 10)).toBe(true);
    expect(reaches(shift(9_99, 100_00), 10)).toBe(false);
    expect(reaches(shift(0, 0), 10)).toBe(false);
    expect(reaches(shift(1, 0), 100)).toBe(true);
  });

  it("says a percentage to one decimal, and none of nothing", () => {
    expect(shiftPercent(shift(-1, 3))).toBe(33.3);
    expect(shiftPercent(shift(5, 0))).toBeNull();
  });

  it("weighs what the family is asked against all it agreed to, leaving new lines out", () => {
    const promised: { amount: ReturnType<typeof inr> }[] = [];
    const asked = { approved: inr(1_000), estimate: inr(1_200), isAsked: true, promised };
    const others = [
      { approved: inr(1_000), estimate: inr(5_000), isAsked: false, promised },
      { approved: null, estimate: inr(9_000), isAsked: true, promised },
    ];
    expect(askedShift([asked, ...others])).toEqual(shift(200, 11_000));
    // What AMPM said yes to at their own request was decided then.
    const theirs = { ...asked, promised: [{ amount: inr(200) }] };
    expect(askedShift([theirs, ...others])).toEqual(shift(0, 11_000));
  });

  it("weighs a vendor's price in place of the plan, and the dearest of those they choose between (D-332)", () => {
    const line = (vendors: readonly number[], status: BudgetLineInternalView["status"]) =>
      ({
        approved: inr(1_000),
        estimate: inr(1_100),
        promised: [],
        status,
        vendorsAsked: vendors.map((minor) => ({ amount: inr(minor) })),
      }) as unknown as BudgetLineInternalView;
    expect(askedLine(line([], "approved"))).toMatchObject({ isAsked: false, estimate: inr(1_100) });
    expect(askedLine(line([], "proposed"))).toMatchObject({ isAsked: true, estimate: inr(1_100) });
    const choosing = line([1_300, 1_500, 1_200], "approved");
    expect(askedLine(choosing)).toMatchObject({ isAsked: true, estimate: inr(1_500) });
    expect(askedLine(choosing, inr(1_250))).toMatchObject({ isAsked: true, estimate: inr(1_250) });
  });

  it("knows beforehand that a yes would have others look again, for a line or for the whole", () => {
    const line = (approved: number | null, estimate: number, isAsked = true) => ({
      approved: approved === null ? null : inr(approved),
      estimate: inr(estimate),
      isAsked,
      promised: [],
    });
    const rest = line(9_000, 20_000, false);
    expect(isLargeAsk([line(1_000, 1_100), rest], LIMITS)).toBe(true);
    expect(isLargeAsk([line(1_000, 1_090), rest], LIMITS)).toBe(false);
    // Three small ones that come to five percent of everything.
    const small = line(3_000, 3_180);
    expect(isLargeAsk([small, small, small, line(1_000, 1_000, false)], LIMITS)).toBe(true);
    // A first amount changes nothing they agreed to, and neither does one decided at their own request.
    expect(isLargeAsk([line(null, 5_000), rest], LIMITS)).toBe(false);
    const theirs = { ...line(1_000, 1_200), promised: [{ amount: inr(200) }] };
    expect(isLargeAsk([theirs, rest], LIMITS)).toBe(false);
  });

  it("leaves a change of fifteen percent with the Project Manager and one above it to a Super Admin", () => {
    expect(needsSuperAdmin(shift(15, 100), LIMITS)).toBe(false);
    expect(needsSuperAdmin(shift(-16, 100), LIMITS)).toBe(true);
    // The first amounts a family agrees to change nothing they agreed to before.
    expect(needsSuperAdmin(shift(0, 0), LIMITS)).toBe(false);
  });

  it("weighs a family's own change on its line and on the whole", () => {
    const total = inr(10_000);
    expect(costStanding({ amount: inr(80), line: inr(1_000), total }, LIMITS)).toEqual({
      ofLine: 8,
      ofTotal: 0.8,
      isLarge: false,
      needsSuperAdmin: false,
    });
    expect(costStanding({ amount: inr(100), line: inr(1_000), total }, LIMITS).isLarge).toBe(true);
    expect(costStanding({ amount: inr(500), line: null, total }, LIMITS)).toMatchObject({
      ofLine: null,
      isLarge: true,
    });
    expect(costStanding({ amount: inr(-1_600), line: null, total }, LIMITS).needsSuperAdmin).toBe(
      true,
    );
    const nothingAgreed = { amount: inr(500), line: null, total: inr(0) };
    expect(costStanding(nothingAgreed, LIMITS)).toMatchObject({ ofTotal: null, isLarge: false });
  });
});
