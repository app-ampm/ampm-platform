import { hoursOver, placeUnder } from "./roster-hours";

/** India's clock on the evening of 13 February 2027. */
const at = (time: string, day = 13): string =>
  new Date(`2027-02-${day}T${time}:00.000+05:30`).toISOString();
const shift = (from: string, until: string, day = 13) => ({
  startsAt: at(from),
  endsAt: at(until, day),
});

describe("the hours over a function's shifts (ARoster)", () => {
  it("runs from the hour of the first to the end of the last", () => {
    const hours = hoursOver([shift("17:20", "20:00"), shift("18:00", "01:00", 14)]);
    expect(hours?.marks.map(({ label }) => label)).toEqual([
      "17:00",
      "18:00",
      "19:00",
      "20:00",
      "21:00",
      "22:00",
      "23:00",
      "00:00",
    ]);
    expect(hours?.marks[4]?.at).toBe(0.5);
  });

  it("has fewer marks over a long day, so that each can be read", () => {
    const hours = hoursOver([shift("08:00", "02:00", 14)]);
    expect(hours?.marks.map(({ label }) => label).slice(0, 3)).toEqual(["08:00", "10:00", "12:00"]);
    expect(hours?.marks).toHaveLength(9);
  });

  it("says where a shift stands under them", () => {
    const [first, second] = [shift("16:00", "00:00", 14), shift("18:00", "20:00")];
    const hours = hoursOver([first, second]);
    expect(hours && placeUnder(hours, first)).toEqual({ start: 0, end: 1 });
    expect(hours && placeUnder(hours, second)).toEqual({ start: 0.25, end: 0.5 });
    expect(hoursOver([])).toBeNull();
  });
});
