import { weddingSummaryFixture } from "./weddings.test-utils";
import {
  daysToGo,
  isNow,
  startsIn,
  weddingDays,
  weddingRowSummary,
  weddingStatus,
  weddingsTitle,
  whenAndWhere,
} from "./weddings.format";

const span = (dateFrom: string, dateTo = dateFrom) => ({ dateFrom, dateTo });
const NOON = new Date("2026-11-06T06:30:00.000Z");

describe("how far off a wedding is", () => {
  it.each([
    ["2026-11-07", "Tomorrow", "Starts tomorrow"],
    ["2026-11-14", "In 8 days", "8 days to go"],
    ["2027-02-13", "In 99 days", "99 days to go"],
    ["2027-02-14", "In 3 months", "100 days to go"],
    ["2027-03-05", "In 3 months", "119 days to go"],
    ["2027-03-06", "In 4 months", "120 days to go"],
    ["2027-11-06", "In 12 months", "365 days to go"],
  ])("a wedding on %s", (day, inTheList, onItsPage) => {
    expect(startsIn(span(day), NOON)).toBe(inTheList);
    expect(daysToGo(span(day), NOON)).toBe(onItsPage);
  });

  it("is now from its first day to its last, then over", () => {
    const days = span("2026-11-05", "2026-11-06");
    expect(startsIn(days, NOON)).toBe("Now");
    expect(isNow(days, NOON)).toBe(true);
    expect(daysToGo(days, NOON)).toBe("Happening now");
    const nextDay = new Date("2026-11-07T06:30:00.000Z");
    expect(startsIn(days, nextDay)).toBe("Over");
    expect(isNow(days, nextDay)).toBe(false);
    expect(daysToGo(days, nextDay)).toBe("Over");
  });

  it("counts by India's day: past midnight there, it is already the next one", () => {
    const eveningInLondon = new Date("2026-11-06T19:00:00.000Z");
    expect(startsIn(span("2026-11-08"), eveningInLondon)).toBe("Tomorrow");
  });
});

describe("what a wedding reads as", () => {
  it("gives its days and its place, and the days alone while no place is chosen", () => {
    const wedding = weddingSummaryFixture();
    expect(whenAndWhere(wedding, NOON)).toBe("12 to 14 February, Jaipur");
    expect(whenAndWhere({ ...wedding, destination: null }, NOON)).toBe("12 to 14 February");
    expect(weddingDays(wedding)).toBe("12 to 14 February 2027");
  });

  it("is one line to a screen reader, saying when the dates are not fixed", () => {
    expect(weddingRowSummary(weddingSummaryFixture(), NOON)).toBe(
      "Ananya & Kabir, 12 to 14 February, Jaipur, In 98 days, Planning, run by Priya Manager",
    );
    expect(weddingRowSummary(weddingSummaryFixture({ datesTentative: true }), NOON)).toContain(
      "dates not fixed",
    );
    const changed = weddingRowSummary(weddingSummaryFixture({ changesToLookAt: 2 }), NOON);
    expect(changed).toContain("Planning, 2 changes to look at, run by");
  });

  it("names where it stands in plain words", () => {
    expect(weddingStatus("setup")).toEqual({ label: "Setting up", tone: "warning" });
    expect(weddingStatus("closure").label).toBe("Closing");
    expect(weddingStatus("closed").label).toBe("Finished");
  });
});

describe("weddingsTitle", () => {
  it("counts all but the finished ones", () => {
    expect(weddingsTitle({ comingUp: 15, mine: 4, closing: 3, finished: 9 })).toBe("18 weddings");
    expect(weddingsTitle({ comingUp: 1, mine: 0, closing: 0, finished: 0 })).toBe("1 wedding");
  });

  it("gives no number while there is none to give", () => {
    expect(weddingsTitle(undefined)).toBe("Weddings");
    expect(weddingsTitle({ comingUp: 0, mine: 0, closing: 0, finished: 5 })).toBe("Weddings");
  });
});
