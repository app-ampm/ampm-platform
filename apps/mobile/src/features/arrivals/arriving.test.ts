import type { Journey } from "@ampm/core";

import { carsFixture, rideFixture, riderFixture } from "../cars/cars.test-utils";
import {
  ANIL,
  FIRST_DAY,
  GOING_HOME,
  JOSHI_FLIGHT,
  journeyFixture,
  LAST_DAY,
  RAO_FLIGHT,
  SUNITA,
  TRAIN,
  travellerFixture,
} from "../travel/travel.test-utils";
import { homesFixture } from "./arrivals.test-utils";
import { arrivingOn, carArrivals, isExpectedNow, matches, type ArrivalsRead } from "./arriving";

const JOURNEYS = [GOING_HOME, TRAIN, JOSHI_FLIGHT, RAO_FLIGHT];
const on = (journeys: readonly Journey[], over: Partial<ArrivalsRead> = {}) =>
  arrivingOn(FIRST_DAY, { journeys, cars: carsFixture(), homes: homesFixture(), ...over });
const names = (journeys: readonly Journey[]) =>
  on(journeys).map(({ journey }) => journey.household.name);
const HERE = "2027-02-12T05:22:00.000Z";

describe("who comes on a day (D-390)", () => {
  it("has those still to come by when they are expected, those without a time last", () => {
    expect(names(JOURNEYS)).toEqual(["Joshi family", "Rao family", "Iyer"]);
    expect(names([{ ...RAO_FLIGHT, date: LAST_DAY }, JOSHI_FLIGHT])).toEqual(["Joshi family"]);
    // Forty minutes late, the Raos come after the train of eleven.
    const train = { ...TRAIN, time: "11:00" };
    expect(names([train, { ...RAO_FLIGHT, lateBy: 40 }])).toEqual(["Iyer", "Rao family"]);
  });

  it("puts those who are here after them, the last to come first", () => {
    const rao = { ...RAO_FLIGHT, arrivedAt: HERE };
    const joshi = { ...JOSHI_FLIGHT, arrivedAt: "2027-02-12T05:40:00.000Z" };
    expect(names([rao, joshi, TRAIN])).toEqual(["Iyer", "Joshi family", "Rao family"]);
  });

  it("leaves out a household of whom nobody comes any more", () => {
    const gone = journeyFixture({ people: [travellerFixture("1", "A", { standing: "gone" })] });
    expect(names([gone, TRAIN])).toEqual(["Iyer"]);
  });

  it("knows their cars, their rooms and whom to ring as far as each is read", () => {
    const [rao] = on([RAO_FLIGHT]);
    expect(rao?.cars?.rides.map(({ car }) => car.name)).toEqual(["Van 1"]);
    expect(rao?.home?.ring?.name).toBe("Sunita Rao");
    expect(on([RAO_FLIGHT], { cars: undefined, homes: undefined })[0]).toMatchObject({
      ...{ cars: null, home: null },
    });
  });
});

describe("whom one press marks as here", () => {
  const [rao] = on([RAO_FLIGHT]);
  const at = (time: string): Date => new Date(`${FIRST_DAY}T${time}:00+05:30`);
  const isDue = (journey: Journey, now: Date, today = FIRST_DAY): boolean => {
    const [arriving] = on([journey]);
    return arriving !== undefined && isExpectedNow(arriving, today, now);
  };

  it("is anybody from half an hour before they are expected", () => {
    expect(rao?.at).toEqual({ date: FIRST_DAY, time: "10:40" });
    expect(isDue(RAO_FLIGHT, at("10:09"))).toBe(false);
    expect(isDue(RAO_FLIGHT, at("10:10"))).toBe(true);
    expect(isDue(RAO_FLIGHT, at("23:00"))).toBe(true);
    expect(isDue({ ...RAO_FLIGHT, lateBy: 40 }, at("10:10"))).toBe(false);
  });

  it("is somebody whose time nobody knows all day, and nobody before their day or twice", () => {
    expect(isDue(TRAIN, at("06:00"))).toBe(true);
    expect(isDue(TRAIN, at("06:00"), "2027-02-11")).toBe(false);
    expect(isDue({ ...RAO_FLIGHT, arrivedAt: HERE }, at("11:00"))).toBe(false);
  });
});

describe("finding somebody", () => {
  const [joshi] = on([JOSHI_FLIGHT]);
  it.each(["joshi", "NIKHIL", "6e 2131", "mumb", ""])("goes by %p", (words) => {
    expect(joshi && matches(joshi, words)).toBe(true);
  });
  it("does not find another", () => {
    expect(joshi && matches(joshi, "rao")).toBe(false);
  });
});

describe("whom each car waits for (AC-11.3)", () => {
  it("has its people by household, with how each comes", () => {
    const [van] = carArrivals(FIRST_DAY, carsFixture(), on([RAO_FLIGHT]));
    expect(van?.own.car.name).toBe("Van 1");
    expect(van?.parties).toEqual([
      expect.objectContaining({
        name: "Rao family",
        people: [riderFixture(ANIL), riderFixture(SUNITA)],
      }),
    ]);
    expect(van?.parties[0]?.arriving?.journey.id).toBe(RAO_FLIGHT.id);
  });

  it("keeps somebody who comes on nothing that day, and a car that goes out for a late one", () => {
    const [van] = carArrivals(FIRST_DAY, carsFixture(), []);
    expect(van?.parties[0]).toMatchObject({ name: "Rao family", arriving: null });
    const next = carsFixture({ rides: [rideFixture({ date: "2027-02-13", time: "00:10" })] });
    expect(carArrivals(FIRST_DAY, next, on([RAO_FLIGHT]))).toHaveLength(1);
    expect(carArrivals(FIRST_DAY, next, [])).toHaveLength(0);
  });

  it("has no car that takes people home", () => {
    const home = carsFixture({ rides: [rideFixture({ direction: "departure" })] });
    expect(carArrivals(FIRST_DAY, home, on([RAO_FLIGHT]))).toEqual([]);
  });
});
