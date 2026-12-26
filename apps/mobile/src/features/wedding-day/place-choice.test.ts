import type { DayFunction } from "@ampm/core";

import { chosenFunction, functionToday, NO_FUNCTION, placeOptions } from "./place-choice";

const fn = (id: string, functionDate: string, startTime: string | null): DayFunction => ({
  id,
  name: id,
  typeKey: "sangeet",
  functionDate,
  startTime,
  venue: null,
  wentLiveAt: null,
  endedAt: null,
});
const HALDI = fn("Haldi", "2027-02-13", "10:00");
const SANGEET = fn("Sangeet", "2027-02-13", "19:30");
const WEDDING = fn("Wedding", "2027-02-14", "18:00");
const ALL = [HALDI, SANGEET, WEDDING];
/** On the clock in India. */
const at = (moment: string): Date => new Date(`${moment}+05:30`);

describe("where something of the day is", () => {
  it("is at the function that began last, until four the next morning", () => {
    expect(functionToday(ALL, at("2027-02-13T08:00:00"))).toBe(HALDI);
    expect(functionToday(ALL, at("2027-02-13T19:00:00"))).toBe(HALDI);
    expect(functionToday(ALL, at("2027-02-13T19:45:00"))).toBe(SANGEET);
    expect(functionToday(ALL, at("2027-02-14T01:30:00"))).toBe(SANGEET);
    expect(functionToday(ALL, at("2027-02-14T04:30:00"))).toBe(WEDDING);
    expect(functionToday(ALL, at("2027-02-20T12:00:00"))).toBeNull();
  });

  it("may be at none", () => {
    expect(placeOptions([HALDI]).map(({ label }) => label)).toEqual(["Haldi", "At no function"]);
    expect([chosenFunction(NO_FUNCTION), chosenFunction(HALDI.id)]).toEqual([null, HALDI.id]);
  });
});
