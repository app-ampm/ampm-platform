import { daysFaults, daysOf } from "./books-days";

const at = (day: string) => new Date(`${day}T06:00:00.000Z`);

describe("the days of AMPM's books (D-343)", () => {
  it.each([
    ["this_month", "2026-12-24", "2026-12-01", "2026-12-24"],
    ["last_month", "2026-12-24", "2026-11-01", "2026-11-30"],
    ["last_month", "2027-01-05", "2026-12-01", "2026-12-31"],
    ["last_month", "2028-03-05", "2028-02-01", "2028-02-29"],
    ["this_year", "2026-12-24", "2026-04-01", "2026-12-24"],
    ["this_year", "2027-03-31", "2026-04-01", "2027-03-31"],
    ["this_year", "2027-04-01", "2027-04-01", "2027-04-01"],
    ["last_year", "2026-12-24", "2025-04-01", "2026-03-31"],
    ["last_year", "2027-02-01", "2025-04-01", "2026-03-31"],
  ] as const)("%s on %s is %s to %s", (span, today, from, to) => {
    expect(daysOf(span, at(today))).toEqual({ from, to });
  });

  it("go by India's calendar, where the year has begun before it has in London", () => {
    const now = new Date("2027-03-31T19:00:00.000Z");
    expect(daysOf("this_year", now)).toEqual({ from: "2027-04-01", to: "2027-04-01" });
  });

  it("say what is wrong with days somebody chose, under the field it is about", () => {
    expect(daysFaults({ from: "2026-04-01", to: "2027-03-31" })).toEqual({});
    expect(daysFaults({ from: "Apr", to: "" })).toEqual({ from: "Choose a day" });
    expect(daysFaults({ from: "2026-04-01", to: "" })).toEqual({ to: "Choose a day" });
    expect(daysFaults({ from: "2026-04-02", to: "2026-04-01" })).toEqual({
      to: "The last day is the first or later",
    });
    expect(daysFaults({ from: "2025-01-01", to: "2026-12-31" })).toEqual({
      to: "Choose a year or less",
    });
  });
});
