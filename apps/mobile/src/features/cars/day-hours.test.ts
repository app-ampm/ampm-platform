import { dayHours, placeOf, tickWords } from "./day-hours";

describe("the hours a day of cars is drawn over (D-389)", () => {
  it("is the board's own day, from eight until six", () => {
    const hours = dayHours([{ time: "13:05", minutes: 120 }]);
    expect(hours.ticks.map(tickWords)).toEqual([
      ...["08:00", "10:00", "12:00", "14:00", "16:00", "18:00"],
    ]);
    expect(dayHours([])).toEqual(hours);
  });

  it("grows for an early train, and for a flight past midnight", () => {
    expect(dayHours([{ time: "05:30", minutes: 60 }]).ticks.map(tickWords)[0]).toBe("04:00");
    const late = dayHours([{ time: "23:30", minutes: 120 }]);
    expect(late.until).toBeGreaterThanOrEqual(25.5 * 60);
    expect(late.ticks.length).toBeLessThanOrEqual(9);
    expect(late.ticks.map(tickWords).at(-1)).toBe("03:00");
  });

  it("puts a ride where it starts, as wide as it lasts", () => {
    const hours = dayHours([]);
    expect(placeOf({ time: "08:00", minutes: 600 }, hours)).toEqual({ left: 0, width: 100 });
    expect(placeOf({ time: "13:00", minutes: 60 }, hours)).toEqual({ left: 50, width: 10 });
  });
});
