import { setToday } from "../../test/clock";
import { functionLook } from "./function-look";
import {
  clockSpan,
  comingWords,
  functionsByDay,
  functionStatus,
  functionSummary,
  isTooSmall,
  outsideWords,
  placeWords,
  roomWords,
  standingLine,
  venueWords,
} from "./functions.format";
import { ALL, BRUNCH, HALDI, KINDS, PHERAS, SANGEET } from "./wedding-functions.test-utils";

beforeEach(() => setToday("2026-12-22T06:30:00.000Z"));

describe("when and where a function is", () => {
  it("gives its times on the 24-hour clock, as far as they are known", () => {
    expect([SANGEET, HALDI, PHERAS].map(clockSpan)).toEqual([
      "19:30 to 01:00",
      "From 10:00",
      undefined,
    ]);
  });

  it("says it with where it stands, under its name", () => {
    expect([SANGEET, HALDI, PHERAS, BRUNCH].map(standingLine)).toEqual([
      "Saturday 13 February, 19:30 to 01:00. Planned",
      "Friday 12 February, from 10:00. Confirmed",
      "Sunday 14 February, no time yet. Planned",
      "Sunday 14 February, from 11:00. Cancelled",
    ]);
  });

  it("names the hotel of a venue that is in one", () => {
    expect([SANGEET, HALDI, PHERAS, BRUNCH].map(venueWords)).toEqual([
      "Darbar Hall, Raj Niwas Palace",
      "Ghat Side Lawn",
      "No venue yet",
      undefined,
    ]);
  });

  it("reads out what its card shows", () => {
    expect(functionSummary(SANGEET)).toBe(
      "Sangeet, 19:30 to 01:00, Darbar Hall, Raj Niwas Palace, Planned",
    );
    expect(functionSummary(BRUNCH)).toBe("Farewell brunch, From 11:00, Cancelled");
  });

  it("says what a venue holds, and that it is too few", () => {
    const hall = { name: "Darbar Hall", capacity: 300 };
    expect(roomWords(hall, 300)).toBe("Holds 300");
    expect(roomWords(hall, 301)).toBe("Holds 300, fewer than the guests expected");
    expect(roomWords({ ...hall, capacity: null }, 900)).toBeUndefined();
  });
});

describe("a function's own venue", () => {
  const { venue } = SANGEET;

  it("says the hotel it is in and what it holds", () => {
    if (!venue) throw new Error("The Sangeet has a venue");
    expect(placeWords(venue)).toBe("Raj Niwas Palace. Holds 300");
    expect(placeWords({ ...venue, hotelName: null, capacity: null })).toBe("Outside the hotels");
  });

  it("is too small only where both numbers are known", () => {
    expect(isTooSmall({ venue, guestEstimate: 300 })).toBe(false);
    expect(isTooSmall({ venue, guestEstimate: 301 })).toBe(true);
    expect(isTooSmall({ venue: venue && { ...venue, capacity: null }, guestEstimate: 900 })).toBe(
      false,
    );
    expect(isTooSmall({ venue: null, guestEstimate: 900 })).toBe(false);
  });
});

describe("how many come", () => {
  it("is said beside how many are expected, as far as either is known", () => {
    expect(comingWords(1168, 1236)).toBe("1,168 coming so far, 1,236 expected");
    expect(comingWords(0, null)).toBe("0 coming so far");
    expect(comingWords(undefined, 90)).toBe("90 guests expected");
    expect(comingWords(undefined, null)).toBeUndefined();
  });
});

describe("a day that isn't the wedding's", () => {
  const wedding = { dateFrom: "2027-02-12", dateTo: "2027-02-14" };

  it("is said to be outside it, and a day of it isn't", () => {
    const outside = "Outside the wedding’s days, 12 to 14 February 2027";
    expect(outsideWords("2027-02-11", wedding)?.replaceAll("\u00A0", " ")).toBe(outside);
    expect(outsideWords("2027-02-15", wedding)?.replaceAll("\u00A0", " ")).toBe(outside);
    for (const day of ["2027-02-12", "2027-02-14", ""])
      expect(outsideWords(day, wedding)).toBeUndefined();
  });
});

describe("the functions of a wedding", () => {
  it("stand under their days", () => {
    expect(
      functionsByDay(ALL).map(({ day, functions }) => [day, functions.map(({ name }) => name)]),
    ).toEqual([
      ["2027-02-12", ["Haldi"]],
      ["2027-02-13", ["Sangeet"]],
      ["2027-02-14", ["Pheras", "Farewell brunch"]],
    ]);
  });
});

describe("how a function looks", () => {
  it("has its own colour and photograph, or the one every other kind shares", () => {
    expect(functionLook(KINDS.ceremony)).toEqual({
      colour: "wedding",
      tone: "wedding",
      photo: "pavilion",
    });
    expect(functionLook(KINDS.brunch)).toMatchObject({ colour: "other", tone: "peacock" });
    expect(functionLook({ key: "cocktails-by-the-pool" })).toEqual(functionLook(KINDS.brunch));
  });
});

describe("where a function stands once it was (D-432)", () => {
  const says = (fn: Parameters<typeof functionStatus>[0], at: string) =>
    functionStatus({ ...fn, status: "confirmed" }, new Date(at)).label;

  it("is over from the morning after the day it ends on, in India", () => {
    // The sangeet of the 13th ends at one in the morning of the 14th.
    expect(says(SANGEET, "2027-02-14T18:00:00.000Z")).toBe("Confirmed");
    expect(says(SANGEET, "2027-02-14T18:31:00.000Z")).toBe("Over");
    // The haldi of the 12th has no end, so it is its own day that counts.
    expect(says(HALDI, "2027-02-12T18:00:00.000Z")).toBe("Confirmed");
    expect(says(HALDI, "2027-02-12T18:31:00.000Z")).toBe("Over");
  });

  it("stays cancelled for one that never was", () => {
    expect(functionStatus(BRUNCH, new Date("2027-06-01T06:30:00.000Z")).label).toBe("Cancelled");
  });
});
