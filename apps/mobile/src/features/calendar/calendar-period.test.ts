import { isWithin, periodOf, stepFrom } from "./calendar-period";

describe("the days the calendar shows", () => {
  it("shows a month's own days, in whole weeks from Monday", () => {
    const period = periodOf("month", "2026-11-06");
    expect(period).toMatchObject({ title: "November 2026", from: "2026-11-01", to: "2026-11-30" });
    // The first is a Sunday: its week begins in October.
    expect(period.weeks[0]).toEqual([
      "2026-10-26",
      "2026-10-27",
      "2026-10-28",
      "2026-10-29",
      "2026-10-30",
      "2026-10-31",
      "2026-11-01",
    ]);
    expect(period.weeks.at(-1)?.at(-1)).toBe("2026-12-06");
  });

  it("shows a week from its Monday", () => {
    const period = periodOf("week", "2026-11-08");
    expect(period).toMatchObject({
      title: "2 to 8 November 2026",
      from: "2026-11-02",
      to: "2026-11-08",
    });
    expect(period.weeks).toHaveLength(1);
    expect(isWithin("2026-11-08", period)).toBe(true);
    expect(isWithin("2026-11-09", period)).toBe(false);
  });

  it("steps by whole months over a year's end, however short the month", () => {
    const december = periodOf("month", "2026-12-31");
    expect(stepFrom(december, 1)).toBe("2027-01-01");
    expect(stepFrom(december, -1)).toBe("2026-11-01");
    expect(stepFrom(periodOf("month", "2027-01-31"), 1)).toBe("2027-02-01");
  });

  it("steps by seven days", () => {
    const week = periodOf("week", "2026-12-30");
    expect(stepFrom(week, 1)).toBe("2027-01-04");
    expect(stepFrom(week, -1)).toBe("2026-12-21");
  });
});
