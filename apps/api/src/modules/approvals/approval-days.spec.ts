import { describe, expect, it } from "vitest";

import { chosenDay, usualDay } from "./approval-days.js";

const day = (text: string) => new Date(`${text}T00:00:00.000Z`);
/** Eleven at night in India on 1 February: still that day there. */
const NOW = new Date("2027-02-01T17:30:00.000Z");

const refusal = (run: () => unknown): unknown => {
  try {
    return run();
  } catch (error) {
    return error;
  }
};

describe("chosenDay", () => {
  it("takes today in India, or any day up to the offer's last", () => {
    expect(chosenDay("2027-02-01", null, NOW)).toEqual(day("2027-02-01"));
    expect(chosenDay("2027-02-20", day("2027-02-20"), NOW)).toEqual(day("2027-02-20"));
  });

  it("refuses a day that has passed in India, though the server's own may not have", () => {
    const justAfterMidnight = new Date("2027-02-01T18:30:00.000Z");
    expect(refusal(() => chosenDay("2027-02-01", null, justAfterMidnight))).toMatchObject({
      code: "validation_failed",
      details: [{ path: "answerBy" }],
    });
  });

  it("refuses a day after the offer has ended", () => {
    expect(refusal(() => chosenDay("2027-02-21", day("2027-02-20"), NOW))).toMatchObject({
      details: [{ path: "answerBy", message: expect.stringContaining("offer ends") }],
    });
  });

  it("says what to do instead once the offer itself has ended", () => {
    expect(refusal(() => chosenDay("2027-02-02", day("2027-01-31"), NOW))).toMatchObject({
      details: [{ path: "answerBy", message: expect.stringContaining("new version") }],
    });
  });
});

describe("chosenDay for a record that is no offer", () => {
  const late = { ended: "It was held already", after: "It is held before that day" };

  it.each([
    ["2027-02-21", late.after],
    ["2027-02-02", late.ended],
  ])("says %s in the record's own words", (chosen, message) => {
    const lastDay = day(message === late.after ? "2027-02-20" : "2027-01-31");
    expect(refusal(() => chosenDay(chosen, lastDay, NOW, late))).toMatchObject({
      details: [{ path: "answerBy", message }],
    });
  });
});

describe("usualDay", () => {
  it("is so many days from today in India", () => {
    expect(usualDay(7, null, NOW)).toEqual(day("2027-02-08"));
  });

  it("stops at the offer's last day, and never before today", () => {
    expect(usualDay(7, day("2027-02-04"), NOW)).toEqual(day("2027-02-04"));
    expect(usualDay(7, day("2027-01-20"), NOW)).toEqual(day("2027-02-01"));
  });
});
