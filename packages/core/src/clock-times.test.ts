import { describe, expect, it } from "vitest";

import {
  CLOCK_TIME,
  endsAfter,
  endsNextDay,
  intoFunction,
  lastingWords,
  minutesOf,
  momentInFunction,
  readTime,
  spokenSpan,
  spokenTime,
} from "./clock-times";

const inOrder = (times: readonly string[], start: string | null) =>
  [...times].sort((a, b) => intoFunction(a, start) - intoFunction(b, start));

describe("times of day at a wedding", () => {
  it("reads hours and minutes on the 24-hour clock, and nothing else", () => {
    for (const time of ["00:00", "09:05", "19:30", "23:59"]) expect(time).toMatch(CLOCK_TIME);
    for (const time of ["24:00", "9:05", "19:60", "19:30:00", "7:30 pm", ""]) {
      expect(time).not.toMatch(CLOCK_TIME);
    }
  });

  it("lets a function end later that day, or past midnight within 16 hours", () => {
    expect(endsAfter("11:00", "15:00")).toBe(true);
    expect(endsAfter("00:00", "23:59")).toBe(true);
    expect(endsAfter("19:30", "01:00")).toBe(true);
    expect(endsAfter("19:30", "11:30")).toBe(true);
    expect(endsAfter("19:30", "11:31")).toBe(false);
    expect(endsAfter("19:30", "18:00")).toBe(false);
    expect(endsAfter("09:00", "08:00")).toBe(false);
    expect(endsAfter("19:30", "19:30")).toBe(false);
    expect(endsNextDay("19:30", "01:00")).toBe(true);
    expect(endsNextDay("11:00", "15:00")).toBe(false);
  });

  it("puts what comes after midnight after what comes before it", () => {
    const night = ["00:30", "19:30", "23:45", "19:00", "21:00"];
    expect(inOrder(night, "19:30")).toEqual(["19:00", "19:30", "21:00", "23:45", "00:30"]);
    expect(inOrder(night, null)).toEqual(["19:00", "19:30", "21:00", "23:45", "00:30"]);
    // An early ceremony: the day has not turned while its guests arrive.
    expect(inOrder(["05:00", "03:30", "07:00"], "05:00")).toEqual(["03:30", "05:00", "07:00"]);
    expect(inOrder(["09:00", "08:15", "16:00"], "09:00")).toEqual(["08:15", "09:00", "16:00"]);
  });

  it("reads a time however it is written", () => {
    for (const text of ["19:30", "19.30", "1930", " 19 30 ", "7:30 pm", "7.30PM", "730 p.m."]) {
      expect(readTime(text)).toBe("19:30");
    }
    expect(readTime("7:30")).toBe("07:30");
    expect(readTime("9")).toBe("09:00");
    expect(readTime("7pm")).toBe("19:00");
    expect(readTime("12 am")).toBe("00:00");
    expect(readTime("12:15 pm")).toBe("12:15");
  });

  it("reads nothing that no clock shows", () => {
    for (const text of ["", "24:00", "19:60", "13 pm", "0 am", "evening", "7:3", "19:30:00"]) {
      expect(readTime(text)).toBeNull();
    }
  });

  it("says a time as a family does", () => {
    expect(["16:00", "19:30", "00:15", "12:05", "09:00"].map(spokenTime)).toEqual([
      "4 pm",
      "7:30 pm",
      "12:15 am",
      "12:05 pm",
      "9 am",
    ]);
    expect(["12:00", "00:00"].map(spokenTime)).toEqual(["12 noon", "12 midnight"]);
  });

  it("says from when until when, or what is not known yet", () => {
    expect(spokenSpan({ startTime: "19:30", endTime: "01:00" })).toBe("7:30 pm to 1 am");
    expect(spokenSpan({ startTime: "19:30", endTime: null })).toBe("From 7:30 pm");
    expect(spokenSpan({ startTime: null, endTime: null })).toBe("Time to come");
  });
});

describe("how long something takes, and how far into the day it is", () => {
  it.each([
    [45, "45 min"],
    [120, "2 h"],
    [90, "1 h 30 min"],
    [0, "0 min"],
  ])("says %i minutes", (minutes, words) => {
    expect(lastingWords(minutes)).toBe(words);
  });

  it("counts from midnight", () => {
    expect(minutesOf("00:00")).toBe(0);
    expect(minutesOf("13:05")).toBe(785);
  });
});

describe("the moment of a line of a programme", () => {
  const sangeet = { functionDate: "2027-02-13", startTime: "19:30" };
  const at = (time: string, fn = sangeet) => momentInFunction(fn, time).toISOString();

  it("is on the function's own day, or the morning after it", () => {
    expect(at("19:30")).toBe("2027-02-13T14:00:00.000Z");
    expect(at("14:00")).toBe("2027-02-13T08:30:00.000Z");
    expect(at("00:30")).toBe("2027-02-13T19:00:00.000Z");
  });

  it("is on its day for one that starts early, or has no start yet", () => {
    const haldi = { functionDate: "2027-02-13", startTime: "05:00" };
    expect(at("04:30", haldi)).toBe("2027-02-12T23:00:00.000Z");
    expect(momentInFunction({ ...haldi, startTime: null }, "09:00").toISOString()).toBe(
      "2027-02-13T03:30:00.000Z",
    );
  });
});
