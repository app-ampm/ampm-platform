import { describe, expect, it } from "vitest";

import { RSVP_COPY } from "./rsvp-copy";
import { dayAndTime, longDay, placeOf, weddingDays } from "./rsvp-format";

const { en: EN, hi: HI } = RSVP_COPY;

describe("days and places on the guest pages", () => {
  it("names the wedding’s days once each part is the same", () => {
    const days = (dateFrom: string, dateTo: string) => weddingDays({ dateFrom, dateTo }, "en-IN");
    expect(days("2027-02-12", "2027-02-14")).toBe("12 to 14 February 2027");
    expect(days("2027-02-12", "2027-02-12")).toBe("12 February 2027");
    expect(days("2027-02-27", "2027-03-01")).toBe("27 February to 1 March 2027");
  });

  it("says a function’s day and time as short as a column’s head", () => {
    expect(dayAndTime({ date: "2027-02-12", startTime: "16:00" }, EN)).toBe("Fri 12, 4 pm");
    expect(dayAndTime({ date: "2027-02-13", startTime: null }, EN)).toBe("Sat 13");
    expect(longDay("2027-01-24", "en-IN")).toBe("Sunday 24 January");
  });

  it("says days and times in Hindi as a family does", () => {
    expect(weddingDays({ dateFrom: "2027-02-12", dateTo: "2027-02-14" }, HI.locale)).toBe(
      "12–14 फ़रवरी 2027",
    );
    expect(longDay("2027-01-24", HI.locale)).toBe("रविवार 24 जनवरी");
    expect(dayAndTime({ date: "2027-02-12", startTime: "16:00" }, HI)).toBe(
      "शुक्र 12, शाम 4\u00a0बजे",
    );
    expect(["00:00", "06:15", "12:00", "15:30", "19:30", "21:00"].map(HI.time)).toEqual([
      "रात 12\u00a0बजे",
      "सुबह 6:15\u00a0बजे",
      "दोपहर 12\u00a0बजे",
      "दोपहर 3:30\u00a0बजे",
      "शाम 7:30\u00a0बजे",
      "रात 9\u00a0बजे",
    ]);
  });

  it("says as much of the place as is known", () => {
    expect(placeOf({ hotel: "Raj Niwas Palace", city: "Udaipur" })).toBe(
      "Raj Niwas Palace, Udaipur",
    );
    expect(placeOf({ hotel: null, city: "Udaipur" })).toBe("Udaipur");
    expect(placeOf({ hotel: null, city: null })).toBe("");
  });
});
