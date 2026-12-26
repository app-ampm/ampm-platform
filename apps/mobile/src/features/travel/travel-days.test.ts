import { openingDay, travelDays, tripWith } from "./travel-days";
import { FIRST_DAY, GOING_HOME, JOSHI_FLIGHT, RAO_FLIGHT, TRAIN } from "./travel.test-utils";

const ALL = [GOING_HOME, TRAIN, JOSHI_FLIGHT, RAO_FLIGHT];

describe("travelDays", () => {
  it("has each day once, with what lands and what leaves on it", () => {
    const days = travelDays(ALL);
    expect(days.map(({ date }) => date)).toEqual([FIRST_DAY, "2027-02-15"]);
    const [first, last] = days;
    expect(
      first?.trips.arrival.map(({ journeys }) => journeys.map(({ household }) => household.name)),
    ).toEqual([["Joshi family", "Rao family"], ["Iyer"]]);
    expect(first?.trips.departure).toEqual([]);
    expect(last?.trips.departure).toHaveLength(1);
    expect(travelDays([])).toEqual([]);
  });
});

describe("openingDay", () => {
  const days = travelDays(ALL);
  it.each([
    ["2027-01-01", FIRST_DAY],
    [FIRST_DAY, FIRST_DAY],
    ["2027-02-13", "2027-02-15"],
    ["2027-03-01", "2027-02-15"],
  ])("on %s it is %s", (today, date) => {
    expect(openingDay(days, today)?.date).toBe(date);
  });
  it("is none while nobody travels", () => {
    expect(openingDay([], FIRST_DAY)).toBeUndefined();
  });
});

describe("tripWith", () => {
  it("finds the whole flight one family is on, and none once it is called off", () => {
    expect(tripWith(ALL, RAO_FLIGHT.id)?.journeys).toHaveLength(2);
    expect(tripWith([TRAIN], RAO_FLIGHT.id)).toBeNull();
  });
});

it("has a day on which only a car goes out, the evening before a flight at night (D-389)", () => {
  const night = { ...GOING_HOME, time: "02:10" };
  const days = travelDays([night], [{ date: "2027-02-14" }, { date: "2027-02-15" }]);
  expect(days.map(({ date, trips }) => [date, trips.departure.length])).toEqual([
    ["2027-02-14", 0],
    ["2027-02-15", 1],
  ]);
});
