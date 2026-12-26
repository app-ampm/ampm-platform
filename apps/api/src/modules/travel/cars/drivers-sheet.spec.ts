import { describe, expect, it } from "vitest";

import { renderDriversSheet, rowOf, type SheetCar, type SheetRide } from "./drivers-sheet.js";

/* A day of the cars on paper (D-389). Every name is made up. */

const NOW = new Date("2027-02-11T06:00:00.000Z");

const ride = (over: Partial<SheetRide> = {}): SheetRide => ({
  ...{ direction: "arrival", date: "2027-02-12", time: "13:05", minutes: 120, notes: null },
  parties: [
    { journey: "6E 2131 from Mumbai, 13:05", names: ["Vikram Rao", "Nisha Rao"] },
    { journey: "Train 12963, 13:10", names: ["Lata Iyer"] },
  ],
  ...over,
});
const VAN: SheetCar = {
  ...{ name: "Van 3", seats: 6, registration: "RJ 27 AB 1234", driverName: "Suresh" },
  rides: [ride(), ride({ time: "15:30" })],
};

describe("a ride on the drivers' sheet", () => {
  it("says when to be there, whom to meet on what, and when the car is back", () => {
    expect(rowOf(ride({ notes: "Sign: Rao" }))).toEqual({
      cells: ["13:05", "Meet 3 people", "Back by 15:05"],
      detail:
        "6E 2131 from Mumbai, 13:05: Vikram Rao, Nisha Rao\nTrain 12963, 13:10: Lata Iyer\nSign: Rao",
    });
  });

  it("takes them home, and says when that ends on the next morning", () => {
    const parties = [{ journey: "By road, no time known", names: ["Lata Iyer"] }];
    const late = rowOf(ride({ direction: "departure", time: "23:30", parties }));
    expect(late.cells).toEqual(["23:30", "Take 1 person", "Back by 01:30 the next day"]);
  });
});

describe("the sheet", () => {
  it("is one PDF for the day, the same to the byte while nothing changed", async () => {
    const of = { wedding: "Rhea & Aarav", date: "2027-02-12", cars: [VAN], phone: "+912944000000" };
    const bytes = await renderDriversSheet(of, NOW);
    expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
    expect(bytes.equals(await renderDriversSheet(of, NOW))).toBe(true);
    const alone = { ...VAN, driverName: null, registration: null, seats: 1 };
    const other = await renderDriversSheet({ ...of, cars: [alone], phone: null }, NOW);
    expect(bytes.equals(other)).toBe(false);
  });
});
