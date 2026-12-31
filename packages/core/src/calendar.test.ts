import { describe, expect, it } from "vitest";

import {
  addDays,
  daysBetween,
  addMonths,
  dayInFull,
  dayOfWeek,
  monthInWeeks,
  monthOf,
  monthsAfter,
  monthTitle,
  monthWeeks,
  readDay,
  shortDayOfWeek,
  weekFrom,
} from "./calendar";
import { CALENDAR_DAYS_MOST } from "./schemas/team-calendar";

describe("readDay", () => {
  it("reads a day however it is written, the day before the month", () => {
    for (const text of [
      "2027-02-14",
      " 14 February 2027 ",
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
      "31 February 2027",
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

  it("keep a day where the month has it, and end it early where it has not", () => {
    expect(monthsAfter("2027-02-14", 12)).toBe("2028-02-14");
    expect(monthsAfter("2027-12-31", 2)).toBe("2028-02-29");
    expect(monthsAfter("2028-02-29", 12)).toBe("2029-02-28");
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

describe("the weeks of the team's calendar", () => {
  it("run from Monday to Sunday, across months and years", () => {
    expect(weekFrom("2027-04-22")).toEqual(weekFrom("2027-04-19"));
    expect(weekFrom("2027-04-25")[0]).toBe("2027-04-19");
    expect(weekFrom("2027-01-01")).toEqual([
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
      "2027-01-03",
    ]);
  });

  it("are whole in a month's, with the days of the months beside it", () => {
    const november = monthInWeeks({ year: 2026, month: 11 });
    expect(november).toHaveLength(6);
    expect(november[0]?.[0]).toBe("2026-10-26");
    expect(november.at(-1)?.at(-1)).toBe("2026-12-06");
    // A February that starts on a Monday fills four weeks and no more.
    expect(monthInWeeks({ year: 2027, month: 2 })).toHaveLength(4);
  });

  it("are never more than a page of the calendar asks for", () => {
    const months = Array.from({ length: 48 }, (_, by) => addMonths({ year: 2026, month: 1 }, by));
    const most = Math.max(...months.map((month) => monthInWeeks(month).length));
    expect(most * 7).toBe(CALENDAR_DAYS_MOST);
  });
});

it("counts the days from one to another, over a month's end and back", () => {
  expect(daysBetween("2027-02-12", "2027-02-14")).toBe(2);
  expect(daysBetween("2028-02-28", "2028-03-01")).toBe(2);
  expect(daysBetween("2027-03-01", "2027-02-28")).toBe(-1);
});

describe("addDays", () => {
  it("counts on and back over the end of a month", () => {
    expect(addDays("2027-02-28", 1)).toBe("2027-03-01");
    expect(addDays("2028-03-01", -1)).toBe("2028-02-29");
  });
});
