import { describe, expect, it } from "vitest";

import { calendarWhen } from "./calendar-when.js";

const day = "2027-02-13";

describe("calendarWhen", () => {
  it("is the whole day while nobody has said the time", () => {
    expect(calendarWhen({ day, time: null, until: null })).toEqual({ day });
  });

  it("is a moment in India, with an end only when one is known", () => {
    const from = new Date("2027-02-13T14:00:00.000Z");
    expect(calendarWhen({ day, time: "19:30", until: null })).toEqual({ from, until: null });
    const until = new Date("2027-02-13T17:00:00.000Z");
    expect(calendarWhen({ day, time: "19:30", until: "22:30" })).toEqual({ from, until });
  });

  it("ends the next morning when the end is earlier than the start", () => {
    const until = new Date("2027-02-13T19:30:00.000Z"); // 01:00 in India on the 14th
    expect(calendarWhen({ day, time: "19:30", until: "01:00" })).toMatchObject({ until });
  });
});
