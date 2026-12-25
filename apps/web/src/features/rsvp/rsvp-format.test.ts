import { describe, expect, it } from "vitest";

import { dayAndTime, longDay, placeOf, weddingDays } from "./rsvp-format";

describe("days and places on the guest pages", () => {
  it("names the wedding’s days once each part is the same", () => {
    const days = (dateFrom: string, dateTo: string) => weddingDays({ dateFrom, dateTo }, "en-IN");
    expect(days("2027-02-12", "2027-02-14")).toBe("12–14 February 2027");
    expect(days("2027-02-12", "2027-02-12")).toBe("12 February 2027");
    expect(days("2027-02-27", "2027-03-01")).toBe("27 February – 1 March 2027");
  });

  it("says a function’s day and time as short as a column’s head", () => {
    expect(dayAndTime({ date: "2027-02-12", startTime: "16:00" }, "en-IN")).toBe("Fri 12, 4 pm");
    expect(dayAndTime({ date: "2027-02-13", startTime: null }, "en-IN")).toBe("Sat 13");
    expect(longDay("2027-01-24", "en-IN")).toBe("Sunday 24 January");
  });

  it("says as much of the place as is known", () => {
    expect(placeOf({ hotel: "Raj Niwas Palace", city: "Udaipur" })).toBe(
      "Raj Niwas Palace, Udaipur",
    );
    expect(placeOf({ hotel: null, city: "Udaipur" })).toBe("Udaipur");
    expect(placeOf({ hotel: null, city: null })).toBe("");
  });
});
