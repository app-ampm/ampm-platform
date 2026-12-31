import { afterEach, describe, expect, it, vi } from "vitest";

import {
  clockTime,
  formatDay,
  formatDayRange,
  formatShortDayRange,
  formatMoment,
  formatNearDay,
  formatShortDay,
  hasDayPassed,
  indiaDate,
  indiaMidnight,
  indiaMoment,
  indiaClock,
  indiaDay,
  passedWeddingDate,
  relativeDay,
  type DateFormatOptions,
  withShortMonths,
} from "./dates";

const WRITTEN: DateFormatOptions = { day: "written" };

/** A moment built from the device's own calendar, so the expected day holds in any time zone. */
const localMoment = (year: number, monthIndex: number, day: number, hour: number): string =>
  new Date(year, monthIndex, day, hour, 30).toISOString();

describe("formatDay", () => {
  it("writes the day, the month in full and the year", () => {
    expect(formatDay("2027-02-12")).toBe("12 February 2027");
    expect(formatDay("2027-03-02")).toBe("2 March 2027");
    expect(formatDay("2026-12-31")).toBe("31 December 2026");
  });

  it("writes every month in English, whatever the locale", () => {
    const months =
      "January February March April May June July August September October November December".split(
        " ",
      );
    months.forEach((month, index) => {
      const iso = `2027-${String(index + 1).padStart(2, "0")}-01`;
      expect(formatDay(iso)).toBe(`1 ${month} 2027`);
    });
  });

  it("writes the month as a word, never in capitals", () => {
    expect(formatDay("2027-09-12")).toBe("12 September 2027");
  });

  it("reads a date-time as the day it was on the device", () => {
    expect(formatDay(localMoment(2026, 10, 2, 6))).toBe("2 November 2026");
    expect(formatDay(localMoment(2026, 10, 2, 23))).toBe("2 November 2026");
    expect(formatDay("2026-11-02T06:30")).toBe("2 November 2026");
  });

  it("knows leap years", () => {
    expect(formatDay("2028-02-29")).toBe("29 February 2028");
    expect(formatDay("2000-02-29")).toBe("29 February 2000");
    expect(formatDay("2027-02-29")).toBe("2027-02-29");
    expect(formatDay("2100-02-29")).toBe("2100-02-29");
    expect(formatDay(localMoment(2028, 1, 29, 12))).toBe("29 February 2028");
  });

  it("gives back a value that names no day rather than guessing one", () => {
    for (const value of ["soon", "", "2", "12/02/2027", "2027-02-30", "2027-13-01", "2027-00-10"]) {
      expect(formatDay(value)).toBe(value);
      expect(formatDay(value)).toBe(value);
    }
    for (const value of ["2027-02-12T25:00:00.000Z", "2027-02-30T10:00:00Z", "2027-02-29T10:00Z"]) {
      expect(formatDay(value)).toBe(value);
      expect(formatDay(value, WRITTEN)).toBe(value);
    }
  });

  it("keeps a date-only value as written whichever reading is asked for", () => {
    expect(formatDay("2027-02-12", WRITTEN)).toBe("12 February 2027");
    expect(formatDay("2027-02-12", { day: "local" })).toBe("12 February 2027");
  });
});

describe("formatDayRange", () => {
  it("never repeats a month or a year", () => {
    expect(formatDayRange("2027-02-12", "2027-02-14")).toBe("12 to 14 February 2027");
    expect(formatDayRange("2027-02-28", "2027-03-02")).toBe("28 February to 2 March 2027");
    expect(formatDayRange("2026-12-30", "2027-01-02")).toBe("30 December 2026 to 2 January 2027");
  });

  it("writes one day when both ends fall on it", () => {
    expect(formatDayRange("2027-02-12", "2027-02-12")).toBe("12 February 2027");
    expect(formatDayRange("2027-02-12", localMoment(2027, 1, 12, 18))).toBe("12 February 2027");
  });

  it("repeats neither a month nor a year", () => {
    expect(formatDayRange("2027-02-12", "2027-02-14")).toBe("12 to 14 February 2027");
    expect(formatDayRange("2027-02-28", "2027-03-02")).toBe("28 February to 2 March 2027");
    expect(formatDayRange("2027-12-30", "2028-01-02")).toBe("30 December 2027 to 2 January 2028");
    expect(formatDayRange("2027-09-12", "2027-09-14")).toBe("12 to 14 September 2027");
  });

  it("compacts date-times by the device's days", () => {
    expect(formatDayRange(localMoment(2026, 10, 2, 9), localMoment(2026, 10, 4, 21))).toBe(
      "2 to 4 November 2026",
    );
  });

  it("writes both ends in full when either names no day", () => {
    expect(formatDayRange("soon", "2027-02-14")).toBe("soon to 14 February 2027");
    expect(formatDayRange("2027-02-12", "later")).toBe("12 February 2027 to later");
  });
});

describe("time zones", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("keeps a calendar date on its day west and east of Greenwich", () => {
    for (const zone of ["America/Los_Angeles", "Pacific/Pago_Pago", "Pacific/Kiritimati"]) {
      vi.stubEnv("TZ", zone);
      expect(formatDay("2027-02-12")).toBe("12 February 2027");
      expect(formatDayRange("2027-02-28", "2027-03-02")).toBe("28 February to 2 March 2027");
      expect(formatDayRange("2026-12-31", "2027-01-01")).toBe("31 December 2026 to 1 January 2027");
    }
  });

  it("dates a moment by the reader's own calendar", () => {
    vi.stubEnv("TZ", "Asia/Kolkata");
    expect(formatDay("2026-11-01T20:00:00.000Z")).toBe("2 November 2026");
    vi.stubEnv("TZ", "America/Los_Angeles");
    expect(formatDay("2026-11-02T06:30:00.000Z")).toBe("1 November 2026");
  });

  it("keeps a day sent as a date-time on the day it writes, when asked, west and east alike", () => {
    // A due date picked as 31 Jan goes out as midnight UTC, which New York's calendar puts on 30 Jan.
    vi.stubEnv("TZ", "America/New_York");
    expect(formatDay("2027-01-31T00:00:00.000Z")).toBe("30 January 2027");
    for (const zone of ["America/New_York", "Asia/Kolkata", "Pacific/Kiritimati"]) {
      vi.stubEnv("TZ", zone);
      expect(formatDay("2027-01-31T00:00:00.000Z", WRITTEN)).toBe("31 January 2027");
      expect(formatDay("2027-01-31T23:30:00.000Z", WRITTEN)).toBe("31 January 2027");
      expect(formatDay("2027-01-31T21:00:00-05:00", WRITTEN)).toBe("31 January 2027");
      expect(formatDayRange("2027-01-31T00:00:00.000Z", "2027-02-02T00:00:00.000Z", WRITTEN)).toBe(
        "31 January to 2 February 2027",
      );
    }
  });
});

describe("indiaClock", () => {
  it("reads India's clock past midnight and into the half hour", () => {
    expect(indiaClock("2027-02-13T14:00:00.000Z")).toBe("19:30");
    expect(indiaClock(new Date("2027-02-13T18:45:00.000Z"))).toBe("00:15");
  });
});

describe("indiaDay", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("turns over at midnight in India, whatever zone the reader or the server keeps", () => {
    for (const zone of ["UTC", "Asia/Kolkata", "America/Los_Angeles"]) {
      vi.stubEnv("TZ", zone);
      expect(indiaDay(new Date("2026-11-25T18:29:59.000Z"))).toBe("2026-11-25");
      expect(indiaDay(new Date("2026-11-25T18:30:00.000Z"))).toBe("2026-11-26");
    }
  });

  it("reads a day picked on a form, sent as midnight UTC, as that same day", () => {
    expect(indiaDay(new Date("2026-12-31T00:00:00.000Z"))).toBe("2026-12-31");
  });
});

describe("indiaMoment", () => {
  it("is when a clock in India shows that time, the day before in UTC for a morning's", () => {
    expect(indiaMoment("2027-02-13", "19:30").toISOString()).toBe("2027-02-13T14:00:00.000Z");
    expect(indiaMoment("2027-02-13", "04:00").toISOString()).toBe("2027-02-12T22:30:00.000Z");
  });
});

describe("indiaMidnight", () => {
  it("is when the day began in India, on either side of midnight there", () => {
    const began = new Date("2026-12-31T18:30:00.000Z");
    expect(indiaMidnight(began)).toEqual(began);
    expect(indiaMidnight(new Date("2027-01-01T18:29:59.999Z"))).toEqual(began);
  });
});

describe("indiaDate", () => {
  it("is today in India, or a day after it, as a picked day is stored", () => {
    const lastMinute = new Date("2026-12-31T18:29:59.000Z");
    const midnight = new Date("2026-12-31T18:30:00.000Z");
    expect(indiaDate(lastMinute)).toEqual(new Date("2026-12-31T00:00:00.000Z"));
    expect(indiaDate(midnight)).toEqual(new Date("2027-01-01T00:00:00.000Z"));
    expect(indiaDate(midnight, 31)).toEqual(new Date("2027-02-01T00:00:00.000Z"));
  });
});

describe("hasDayPassed", () => {
  it("counts by India's calendar: today still stands, and yesterday goes at midnight there", () => {
    const lastMinute = new Date("2026-12-21T18:29:59.000Z");
    const midnight = new Date("2026-12-21T18:30:00.000Z");
    expect(hasDayPassed("2026-12-21", lastMinute)).toBe(false);
    expect(hasDayPassed("2026-12-21", midnight)).toBe(true);
    expect(hasDayPassed("2026-12-22", midnight)).toBe(false);
    expect(hasDayPassed("2020-02-14", midnight)).toBe(true);
  });
});

describe("passedWeddingDate", () => {
  const now = new Date("2026-12-21T06:30:00.000Z");
  const passed = (from?: string | null, to?: string | null) =>
    passedWeddingDate({ tentativeDateFrom: from, tentativeDateTo: to }, now);

  it("names the first of the dates that has passed, and takes today and later", () => {
    expect(passed("2026-12-20", "2026-12-22")).toBe("tentativeDateFrom");
    expect(passed("2026-02-12", "2026-02-14")).toBe("tentativeDateFrom");
    expect(passed(undefined, "2026-02-14")).toBe("tentativeDateTo");
    expect(passed("2026-12-21", "2026-12-21")).toBeNull();
  });

  it("asks nothing of dates not given", () => {
    expect(passed()).toBeNull();
    expect(passed(null, null)).toBeNull();
    expect(passed("", "")).toBeNull();
  });
});

describe("formatMoment", () => {
  it("writes the device's day and its time on the 24-hour clock", () => {
    expect(formatMoment(new Date(2026, 10, 5, 18, 2).toISOString())).toBe("5 November 2026, 18:02");
    expect(formatMoment(new Date(2027, 0, 9, 7, 5).toISOString())).toBe("9 January 2027, 07:05");
  });

  it("returns what it cannot read as given", () => {
    expect(formatMoment("not-a-date")).toBe("not-a-date");
  });
});

describe("clockTime and relativeDay", () => {
  it("give the 24-hour time and Today, Yesterday or the day, on the device's calendar", () => {
    const now = new Date(2027, 1, 12, 15, 0);
    expect(clockTime(new Date(2027, 1, 12, 9, 5).toISOString())).toBe("09:05");
    expect(clockTime("not a date")).toBe("");
    expect(relativeDay(new Date(2027, 1, 12, 8, 0).toISOString(), now)).toBe("Today");
    expect(relativeDay(new Date(2027, 1, 11, 23, 0).toISOString(), now)).toBe("Yesterday");
    expect(relativeDay("2027-02-01", now)).toBe("1 February 2027");
  });
});

describe("formatShortDay", () => {
  it("leaves the year out in the year it is read in and in the months ahead", () => {
    const now = new Date(2026, 10, 6, 12, 0);
    expect(formatShortDay("2026-12-05", now)).toBe("5 Dec");
    expect(formatShortDay("2026-02-05", now)).toBe("5 Feb");
    expect(formatShortDay("2027-01-05", now)).toBe("5 Jan");
    expect(formatShortDay("not a day", now)).toBe("not a day");
  });
});

describe("formatShortDay further off", () => {
  it("keeps the year of a day a year ahead or in an earlier year", () => {
    const now = new Date(2026, 10, 6, 12, 0);
    expect(formatShortDay("2027-11-05", now)).toBe("5 Nov 2027");
    expect(formatShortDay("2025-12-05", now)).toBe("5 Dec 2025");
  });
});

describe("formatNearDay", () => {
  const now = new Date(2026, 11, 21, 12, 0);

  it("writes the month in full, without the year in the months ahead", () => {
    expect(formatNearDay("2027-01-07", now)).toBe("7 January");
    expect(formatNearDay("2026-02-05", now)).toBe("5 February");
  });

  it("keeps the year of a day further off, and gives back what names no day", () => {
    expect(formatNearDay("2029-01-07", now)).toBe("7 January 2029");
    expect(formatNearDay("not a day", now)).toBe("not a day");
  });
});

describe("formatShortDayRange", () => {
  const now = new Date(2026, 11, 21, 12, 0);

  it("leaves the year out of a span less than a year ahead", () => {
    expect(formatShortDayRange("2027-02-12", "2027-02-14", now)).toBe("12 to 14 February");
    expect(formatShortDayRange("2027-02-28", "2027-03-02", now)).toBe("28 February to 2 March");
  });

  it("keeps the year of a later, a past or a two-year span", () => {
    expect(formatShortDayRange("2027-12-12", "2027-12-14", now)).toBe("12 to 14 December 2027");
    expect(formatShortDayRange("2026-02-12", "2026-02-14", now)).toBe("12 to 14 February 2026");
    expect(formatShortDayRange("2026-12-30", "2027-01-02", now)).toBe(
      "30 December 2026 to 2 January 2027",
    );
  });
});

describe("withShortMonths", () => {
  it("says the months of a sentence in three letters", () => {
    expect(withShortMonths("12 to 14 February")).toBe("12 to 14 Feb");
    expect(withShortMonths("28 February to 2 March 2027")).toBe("28 Feb to 2 Mar 2027");
    expect(withShortMonths("")).toBe("");
  });
});
