import { tripsOf, type Journey, type WeddingCars } from "@ampm/core";

import {
  ANIL,
  GOING_HOME,
  JOSHI_FLIGHT,
  journeyFixture,
  RAO_FLIGHT,
  TRAIN,
} from "../travel/travel.test-utils";
import { carsFixture, rideFixture, riderFixture, VAN_1, VAN_2 } from "./cars.test-utils";
import { firstWithoutCar } from "./no-car.format";

const NO_RIDES = carsFixture({ rides: [] });

const first = (journeys: readonly Journey[], cars: WeddingCars = NO_RIDES) => {
  const way = (direction: Journey["direction"]) =>
    tripsOf(journeys.filter((each) => each.direction === direction));
  return firstWithoutCar({
    trips: { arrival: way("arrival"), departure: way("departure") },
    journeys,
    cars,
  });
};

describe("those who have no car yet (ATravel)", () => {
  it("names a family, when it lands and the smallest car that is free", () => {
    expect(first([RAO_FLIGHT])).toMatchObject({
      title: "Rao family has no car",
      text: "They land at 10:40, on 6E 2131 from Mumbai. Van 1 is free all day, with 6 seats.",
      action: "Send this car",
    });
  });

  it("counts some of a family, and names two", () => {
    const some = carsFixture({ rides: [rideFixture({ people: [riderFixture(ANIL)] })] });
    expect(first([RAO_FLIGHT], some)?.title).toBe("1 of Rao family has no car");
    const both = [RAO_FLIGHT, { ...JOSHI_FLIGHT, needsPickup: true }];
    expect(first(both)?.title).toBe("Joshi family and Rao family have no car");
    const third = journeyFixture({ id: "3", household: { id: "3", name: "Iyer" } });
    expect(first([...both, third])?.title).toBe("5 people have no car");
  });

  it("says when no car is free, that nobody knows the time, and that there is no car at all", () => {
    const small = { cars: [{ ...VAN_1, seats: 1 }], rides: [] };
    expect(first([RAO_FLIGHT], small)).toMatchObject({
      text: "They land at 10:40, on 6E 2131 from Mumbai. No car with enough seats is free then.",
      action: "Give them a car",
    });
    expect(first([{ ...TRAIN, needsPickup: true }])?.text).toBe(
      "They arrive on Friday 12 February, on Train 12963 from Delhi. Nobody has said at what time.",
    );
    expect(first([RAO_FLIGHT], { cars: [], rides: [] })).toMatchObject({
      text: "They land at 10:40, on 6E 2131 from Mumbai. The wedding has no cars yet.",
      action: "Add a car",
    });
  });

  it("takes a car that is out at another time of the day", () => {
    const out = rideFixture({ carId: VAN_2.id, time: "20:00", people: [] });
    expect(first([RAO_FLIGHT], { cars: [VAN_2], rides: [out] })?.text).toContain(
      "Van 2 is free then, with 12 seats.",
    );
  });

  it("goes on to those who leave, and is nothing once everybody has one", () => {
    expect(first([JOSHI_FLIGHT, GOING_HOME])?.text).toMatch(/^They leave at 19:05/);
    expect(first([JOSHI_FLIGHT])).toBeNull();
    expect(first([RAO_FLIGHT], carsFixture())).toBeNull();
  });
});
