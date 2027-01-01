import type { ClientFunction } from "@ampm/core";

import { setToday } from "../../test/clock";
import {
  familySentence,
  functionSpoken,
  functionWhen,
  programmeTitle,
  standingFunctions,
  standingWords,
} from "./family-function.format";
import { SANGEET } from "./own-weddings.fixtures";

const fn = (over: Partial<ClientFunction> = {}): ClientFunction => ({ ...SANGEET, ...over });
const OFF = fn({ status: "cancelled", cancelledAt: "2026-12-20T06:30:00.000Z" });

beforeEach(() => setToday("2026-12-22T06:30:00.000Z"));

describe("when a function is, as a family says it (CP-22)", () => {
  it("has its day and its time, or that the time is to come", () => {
    expect(functionWhen(fn())).toBe("Sat 13 Feb, 7:30 pm");
    expect(functionWhen(fn({ startTime: null }))).toBe("Sat 13 Feb, time to come");
  });

  it("is one sentence on its own page, with what is not settled said", () => {
    expect(familySentence(fn())).toBe("Saturday 13 February, 7:30 pm to 1 am. Lakeside Lawn.");
    expect(familySentence(fn({ endTime: null, venue: null }))).toBe(
      "Saturday 13 February, from 7:30 pm. The venue is still to come.",
    );
    // Nobody is waiting for the venue of one that is off.
    expect(familySentence({ ...OFF, venue: null })).toBe("Saturday 13 February, 7:30 pm to 1 am.");
  });

  it.each([
    ["10:00", "How the morning goes"],
    ["12:00", "How the afternoon goes"],
    ["16:30", "How the afternoon goes"],
    ["17:00", "How the evening goes"],
    [null, "How it goes"],
  ])("calls the programme of one from %s “%s”", (startTime, title) => {
    expect(programmeTitle({ startTime })).toBe(title);
  });
});

describe("whether it is going ahead", () => {
  it("says so, or since when it is off (AC-07.4)", () => {
    expect(standingWords(fn())).toBe("Planned");
    expect(standingWords(OFF)).toBe("Cancelled on 20 December 2026");
    setToday("2027-02-20T06:30:00.000Z");
    expect(standingWords(fn())).toBe("Over");
    setToday("2026-12-22T06:30:00.000Z");
    expect(functionSpoken(fn())).toBe(
      "Sangeet, Saturday 13 February, 7:30 pm, Lakeside Lawn, Planned",
    );
    expect(functionSpoken(OFF)).toContain("Cancelled on 20 December 2026");
    expect(functionSpoken(fn({ venue: null }))).toContain("7:30 pm, Venue to come, Planned");
  });

  it("counts only those still to happen among the home's", () => {
    expect(standingFunctions([fn(), OFF])).toEqual([fn()]);
  });
});
