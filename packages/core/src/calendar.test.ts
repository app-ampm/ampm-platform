import { describe, expect, it } from "vitest";

import {
  addMonths,
  dayInFull,
  dayOfWeek,
  monthOf,
  monthTitle,
  monthWeeks,
  readDay,
  shortDayOfWeek,
} from "./calendar";

describe("readDay", () => {
  it("reads a day however it is written, the day before the month", () => {
    for (const text of [
      "2027-02-14",
      " 14 Feb 2027 ",
      "14 february 2027",
      "14th Feb, 2027",
      "14-Feb-2027",
      "14/2/2027",
      "14.02.2027",
      "14-02-2027",
    ]) {
      expect(readDay(text), text).toBe("2027-02-14");
    }
    expect(readDay("2/1/2027")).toBe("2027-01-02");
    expect(readDay("1 Sept 2027")).toBe("2027-09-01");
  });

  it("guesses nothing: a day half typed, unreal, or with a short year is no day", () => {
    for (const text of [
      "",
      "14 Feb",
      "14 Feb 27",
      "31 Feb 2027",
      "14/13/2027",
      "14 Foo 2027",
      "soon",
    ])
      expect(readDay(text), text).toBeNull();
  });
});

describe("the months of a calendar", () => {
  it("turns the year both ways", () => {
    expect(addMonths({ year: 2026, month: 12 }, 1)).toEqual({ year: 2027, month: 1 });
    expect(addMonths({ year: 2027, month: 1 }, -1)).toEqual({ year: 2026, month: 12 });
    expect(addMonths(monthOf("2027-02-14"), 0)).toEqual({ year: 2027, month: 2 });
  });

  it("names a month and a day in full", () => {
    expect(monthTitle({ year: 2027, month: 2 })).toBe("February 2027");
    expect(dayInFull("2027-02-14")).toBe("Sunday 14 February 2027");
    expect(dayOfWeek("2027-02-14")).toBe("Sunday 14 February");
    expect(shortDayOfWeek("2027-02-14")).toBe("Sun 14 Feb");
    expect(shortDayOfWeek("2027-09-02")).toBe("Thu 2 Sep");
  });

  it("lays a month out in weeks from Sunday, every day once", () => {
    const weeks = monthWeeks({ year: 2027, month: 2 });
    expect(weeks[0]).toEqual([
      null,
      "2027-02-01",
      "2027-02-02",
      "2027-02-03",
      "2027-02-04",
      "2027-02-05",
      "2027-02-06",
    ]);
    expect(weeks.at(-1)?.slice(0, 2)).toEqual(["2027-02-28", null]);
    const days = (year: number, month: number) =>
      monthWeeks({ year, month }).flat().filter(Boolean);
    expect(days(2028, 2)).toHaveLength(29);
    expect(days(2026, 12)).toHaveLength(31);
  });
});
