import { describe, expect, it } from "vitest";

import { byOurClock, whenItHappened } from "./when-it-happened.js";

const NOW = new Date("2027-02-13T15:00:00.000Z");

describe("whenItHappened", () => {
  it("is what the phone says, for one that was without a signal", () => {
    const told = "2027-02-13T14:05:00.000Z";
    expect(whenItHappened(told, NOW).toISOString()).toBe(told);
  });

  it("is now where the phone says nothing, or runs ahead", () => {
    expect(whenItHappened(undefined, NOW)).toBe(NOW);
    expect(whenItHappened("2027-02-13T15:20:00.000Z", NOW)).toBe(NOW);
  });

  it("is never before what it is about was there", () => {
    const madeAt = new Date("2027-02-13T14:30:00.000Z");
    expect(whenItHappened("1999-01-01T00:00:00.000Z", NOW, madeAt)).toBe(madeAt);
    const told = "2027-02-13T14:45:00.000Z";
    expect(whenItHappened(told, NOW, madeAt).toISOString()).toBe(told);
  });
});

describe("byOurClock", () => {
  const now = new Date("2027-02-13T15:00:00.000Z");
  const told = "2027-02-13T14:05:00.000Z";

  it("leaves a time alone where the phone's clock is right, or the request was slow", () => {
    expect(byOurClock(told, "2027-02-13T15:00:20.000Z", now)).toBe(told);
    expect(byOurClock(told, "2027-02-13T14:58:30.000Z", now)).toBe(told);
  });

  it("puts one right by as much as the phone is ahead or behind", () => {
    expect(byOurClock(told, "2027-02-13T16:00:00.000Z", now)).toBe("2027-02-13T13:05:00.000Z");
    expect(byOurClock(told, "2027-02-13T14:30:00.000Z", now)).toBe("2027-02-13T14:35:00.000Z");
  });

  it("puts one right however wrong the phone's clock is", () => {
    const [then, sent] = ["2001-01-01T00:05:00.000Z", "2001-01-01T01:00:00.000Z"];
    expect(byOurClock(then, sent, now)).toBe(told);
  });

  it("is now for a time that can't be", () => {
    const right = now.toISOString();
    for (const [then, sent] of [
      ["9999-01-01T00:00:00.000Z", right],
      ["9999-01-01T00:00:00.000Z", "2020-01-01T00:00:00.000Z"],
      ["2027-02-13T15:00:30.000Z", right],
      ["0001-01-01T00:00:00.000Z", right],
      ["0001-01-01T00:00:00.000Z", "9999-01-01T00:00:00.000Z"],
    ] as const) {
      expect(byOurClock(then, sent, now), `${then} sent ${sent}`).toBe(right);
    }
  });
});
