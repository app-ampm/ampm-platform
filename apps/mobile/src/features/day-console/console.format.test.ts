import type { DayFunction } from "@ampm/core";

import { HALDI_SHEET, sheetOf } from "../run-of-show/run-of-show.test-utils";
import { consoleHead, nextWhen, sheetTitle } from "./console.format";

/** 16:20 on the Sangeet's day, the day after the Haldi's. */
const AFTERNOON = new Date("2027-02-13T10:50:00.000Z");
const DAY_BEFORE = new Date("2027-02-12T10:50:00.000Z");
const ON = { wentLiveAt: "2027-02-13T13:00:00.000Z" };
const OVER = { ...ON, endedAt: "2027-02-13T19:00:00.000Z" };
const sheet = (overrides: Partial<DayFunction>) => {
  const entry = sheetOf();
  return { ...entry, function: { ...entry.function, ...overrides } };
};

describe("the title of the day's page (ALive)", () => {
  it("is the function that goes on, with its part of the day", () => {
    expect(consoleHead([HALDI_SHEET, sheet({ ...ON, venue: "Lakeside Lawn" })], AFTERNOON)).toEqual(
      { title: "Sangeet, tonight", line: "Saturday 13 February, Lakeside Lawn" },
    );
    const morning = sheet({ ...ON, startTime: "10:00", venue: null });
    expect(consoleHead([morning], AFTERNOON).title).toBe("Sangeet, today");
  });

  it("names two that go on at once, and no place for both", () => {
    const both = [sheet({ ...ON, name: "Mehendi" }), sheet(ON)];
    expect(consoleHead(both, AFTERNOON)).toEqual({
      title: "Mehendi and Sangeet, tonight",
      line: "Saturday 13 February",
    });
  });

  it("is what comes next, today or on a later day", () => {
    expect(consoleHead([sheet({})], AFTERNOON).title).toBe("The Sangeet is next");
    expect(consoleHead([sheet({})], DAY_BEFORE)).toEqual({
      title: "Nothing is on today",
      line: "next is the Sangeet on Saturday 13 February, 19:30",
    });
  });

  it("doesn't say that nothing was on a day that had one", () => {
    const over = sheet({ ...OVER, name: "Mehendi", functionDate: "2027-02-12" });
    expect(consoleHead([over, sheet({})], DAY_BEFORE).title).toBe("Nothing more is on today");
  });

  it("says once every one is over", () => {
    expect(consoleHead([sheet(OVER)], AFTERNOON)).toEqual({
      title: "Every function is over",
      line: undefined,
    });
  });
});

describe("the words of one function", () => {
  it("call its sheet by its part of the day", () => {
    expect(sheetTitle(sheet({}).function)).toBe("Tonight");
    expect(sheetTitle(sheet({ startTime: "10:00" }).function)).toBe("Today");
    expect(sheetTitle(sheet({ startTime: null }).function)).toBe("Today");
  });

  it("say when the next one is", () => {
    expect(nextWhen(sheet({}), AFTERNOON)).toBe("Today, 19:30");
    expect(nextWhen(sheet({}), DAY_BEFORE)).toBe("Saturday 13 February, 19:30");
  });
});
