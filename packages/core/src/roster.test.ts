import { describe, expect, it } from "vitest";

import { longDays, shiftDay, twoPlaces, type WorkSpan } from "./roster";
import { shiftMoveRequest, shiftTimesFault, shiftUpdateRequest } from "./schemas/roster";

/* What a roster warns of (D-409). Times are written in UTC: 02:30Z is eight in the morning in India. */

const ZOYA = "0192f1a0-0000-7000-8000-000000000001";
const AMAN = "0192f1a0-0000-7000-8000-000000000002";
const span = (id: string | undefined, from: string, until: string, userId = ZOYA): WorkSpan => ({
  ...(id === undefined ? {} : { id }),
  userId,
  startsAt: `2027-02-${from}:00.000Z`,
  endsAt: `2027-02-${until}:00.000Z`,
});
// The board's own day: 07:00 to 14:00 and 16:00 to 01:00 on Saturday 13 February.
const HALDI = span("haldi", "13T01:30", "13T08:30");
const SANGEET = span("sangeet", "13T10:30", "13T19:30");

describe("somebody in two places at once", () => {
  it("is said of each pair that overlaps, and of nothing that only touches", () => {
    const early = span("early", "13T08:00", "13T10:30");
    expect(twoPlaces([SANGEET, HALDI, early])).toEqual([
      { userId: ZOYA, first: HALDI, second: early },
    ]);
    expect(twoPlaces([HALDI, SANGEET])).toEqual([]);
    expect(twoPlaces([HALDI, span("other", "13T02:00", "13T03:00", AMAN)])).toEqual([]);
  });

  it("counts another wedding, but not two others among themselves", () => {
    const elsewhere = span(undefined, "13T08:00", "13T12:00");
    const also = span(undefined, "13T11:00", "13T13:00");
    expect(twoPlaces([HALDI, elsewhere, also])).toEqual([
      { userId: ZOYA, first: HALDI, second: elsewhere },
    ]);
  });
});

describe("a day over the limit", () => {
  it("counts what is worked, and says the break", () => {
    const [day, ...rest] = longDays([SANGEET, HALDI], 12);
    expect(rest).toEqual([]);
    expect(day).toEqual({
      userId: ZOYA,
      day: "2027-02-13",
      from: HALDI.startsAt,
      until: SANGEET.endsAt,
      workedMinutes: 16 * 60,
      breakMinutes: 2 * 60,
    });
    expect(longDays([SANGEET, HALDI], 16)).toEqual([]);
  });

  it("counts an hour once where two shifts share it, and one after midnight with its evening", () => {
    const both = span("both", "13T07:30", "13T11:30");
    expect(longDays([HALDI, SANGEET, both], 12)[0]).toMatchObject({
      workedMinutes: 18 * 60,
      breakMinutes: 0,
    });
    // One o'clock to four at night, after the evening.
    const strike = span("strike", "13T19:30", "13T22:30");
    expect(shiftDay(strike.startsAt)).toBe("2027-02-13");
    expect(longDays([SANGEET, strike], 11)[0]).toMatchObject({ workedMinutes: 12 * 60 });
  });

  it("leaves out a day that is all at other weddings", () => {
    expect(longDays([span(undefined, "13T01:30", "13T19:30")], 12)).toEqual([]);
  });
});

describe("what a shift is sent with", () => {
  it("ends after it starts, within a day", () => {
    expect(shiftTimesFault(HALDI.startsAt, HALDI.endsAt)).toBeUndefined();
    expect(shiftTimesFault(HALDI.endsAt, HALDI.startsAt)).toBe("It ends before it starts");
    expect(shiftTimesFault(HALDI.startsAt, HALDI.startsAt)).toBe("It ends before it starts");
    expect(shiftTimesFault(HALDI.startsAt, "2027-02-14T02:00:00.000Z")).toMatch(/24 hours/);
  });

  it("changes something", () => {
    expect(shiftUpdateRequest.safeParse({}).success).toBe(false);
    expect(shiftMoveRequest.safeParse({ status: "cancelled", version: 1 }).success).toBe(true);
    expect(shiftMoveRequest.safeParse({ status: "cancelled" }).success).toBe(false);
  });
});
