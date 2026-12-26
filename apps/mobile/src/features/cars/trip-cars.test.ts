import type { Trip } from "@ampm/core";

import { JOSHI_FLIGHT, RAO_FLIGHT, SUNITA, ANIL } from "../travel/travel.test-utils";
import { carsFixture, RAO_RIDE, rideFixture, riderFixture, VAN_2 } from "./cars.test-utils";
import { carsOfTrip, hasCars } from "./trip-cars";

const trip = (...journeys: Trip["journeys"][number][]): Pick<Trip, "journeys"> => ({ journeys });
const WANTING = { ...JOSHI_FLIGHT, needsPickup: true };

describe("the cars of a trip (D-389)", () => {
  it("has the rides of everybody on it, and how many who asked still wait", () => {
    const { rides, waiting, isAmiss } = carsOfTrip(trip(RAO_FLIGHT, WANTING), carsFixture());
    expect(rides.map(({ car }) => car.name)).toEqual(["Van 1"]);
    // One of the two Joshis has said no since, so only the other waits.
    expect(waiting).toBe(1);
    expect(isAmiss).toBe(false);
  });

  it("does not wait for those who asked for none", () => {
    expect(carsOfTrip(trip(JOSHI_FLIGHT), carsFixture())).toEqual({
      ...{ rides: [], waiting: 0, isAmiss: false },
    });
  });

  it("names the cars in order when the family goes in two", () => {
    const sunita = rideFixture({ id: "ride-2", carId: VAN_2.id, people: [riderFixture(SUNITA)] });
    const anil = rideFixture({ people: [riderFixture(ANIL)] });
    const cars = carsFixture({ rides: [sunita, anil] });
    expect(carsOfTrip(trip(RAO_FLIGHT), cars).rides.map(({ car }) => car.name)).toEqual([
      "Van 1",
      "Van 2",
    ]);
  });

  it("is amiss once one of its own people travels at another time, and not for another's", () => {
    const moved = [riderFixture(ANIL, { change: "moved" }), riderFixture(SUNITA)];
    const cars = carsFixture({ rides: [rideFixture({ people: moved })] });
    expect(carsOfTrip(trip(RAO_FLIGHT), cars).isAmiss).toBe(true);
    const joshi = WANTING.people.slice(0, 1).map((one) => riderFixture(one));
    const shared = carsFixture({ rides: [rideFixture({ people: [...moved, ...joshi] })] });
    expect(carsOfTrip(trip(WANTING), shared).isAmiss).toBe(false);
  });

  it("has nobody left to send one for once all who come are in one", () => {
    expect(hasCars(trip(RAO_FLIGHT), carsFixture())).toBe(true);
    expect(hasCars(trip(RAO_FLIGHT, JOSHI_FLIGHT), carsFixture())).toBe(false);
  });

  it("has nobody wait who is here already (D-390)", () => {
    const here = { ...WANTING, arrivedAt: "2027-02-12T05:22:00.000Z" };
    expect(carsOfTrip(trip(here), carsFixture()).waiting).toBe(0);
    expect(hasCars(trip(RAO_FLIGHT, here), carsFixture())).toBe(true);
  });

  it("leaves out the ride of a car that is gone, and those the other way", () => {
    expect(carsOfTrip(trip(RAO_FLIGHT), carsFixture({ cars: [] })).rides).toEqual([]);
    const home = { ...RAO_RIDE, direction: "departure" as const };
    expect(carsOfTrip(trip(RAO_FLIGHT), carsFixture({ rides: [home] })).waiting).toBe(2);
  });
});
