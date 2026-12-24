import { describe, expect, it } from "vitest";

import { calendarEntry, teamCalendarQuery } from "./team-calendar";

const ID = "0192f3a0-7d3e-7b1a-9c2f-0000000000a1";

describe("teamCalendarQuery", () => {
  const problem = (from: string, to: string) =>
    teamCalendarQuery.safeParse({ from, to }).error?.issues[0]?.message;

  it("takes a day, a week, and a month with the ends of its weeks", () => {
    expect(problem("2027-04-21", "2027-04-21")).toBeUndefined();
    expect(problem("2027-04-19", "2027-04-25")).toBeUndefined();
    expect(problem("2027-05-31", "2027-07-11")).toBeUndefined();
  });

  it("refuses more days than a page has, and days the wrong way round", () => {
    expect(problem("2027-05-31", "2027-07-12")).toMatch(/42 days or fewer/);
    expect(problem("2027-04-21", "2027-04-20")).toMatch(/first or later/);
    expect(teamCalendarQuery.safeParse({ from: "2027-04-31", to: "2027-05-01" }).success).toBe(
      false,
    );
  });
});

describe("calendarEntry", () => {
  const payment = {
    kind: "payment",
    id: ID,
    day: "2027-04-01",
    time: null,
    title: "The second part",
    isMine: true,
    wedding: { id: ID, name: "Rhea & Aarav" },
  };

  it("has titles, days and times, and no room for an amount", () => {
    expect(calendarEntry.safeParse(payment).success).toBe(true);
    const withMoney = { ...payment, amount: { minor: 100, currency: "INR" } };
    expect(calendarEntry.safeParse(withMoney).success).toBe(false);
  });

  it("says what a kind needs of it", () => {
    const visit = { ...payment, kind: "visit", wedding: null };
    expect(calendarEntry.safeParse(visit).success).toBe(false);
    const whole = { ...visit, enquiryId: ID, client: "Mehta", isConfirmed: false };
    expect(calendarEntry.safeParse(whole).success).toBe(true);
  });
});
