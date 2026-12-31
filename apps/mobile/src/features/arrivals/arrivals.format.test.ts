import type { ArrivalRoom } from "@ampm/core";

import { carsFixture, rideFixture, riderFixture } from "../cars/cars.test-utils";
import {
  ANIL,
  FIRST_DAY,
  GOING_HOME,
  JOSHI_FLIGHT,
  RAO_FLIGHT,
  SUNITA,
  TRAIN,
} from "../travel/travel.test-utils";
import {
  arrivalsHref,
  arrivalsStanding,
  arrivingSummary,
  behindWords,
  dayFigures,
  hereSince,
  roomWords,
  seenWords,
} from "./arrivals.format";
import { homesFixture } from "./arrivals.test-utils";
import { arrivingOn, carArrivals } from "./arriving";

const HERE = "2027-02-12T05:22:00.000Z";
const on = (...journeys: (typeof RAO_FLIGHT)[]) =>
  arrivingOn(FIRST_DAY, { journeys, cars: carsFixture(), homes: homesFixture() });

describe("where the arrivals stand (D-390)", () => {
  it("counts who is here of all who come, on every day", () => {
    const standing = (...journeys: (typeof RAO_FLIGHT)[]) => arrivalsStanding({ journeys });
    expect(standing()).toBe("Nobody has said how they come yet");
    expect(standing(RAO_FLIGHT, GOING_HOME)).toBe("Nobody is here yet. 2 are still to come.");
    expect(standing({ ...RAO_FLIGHT, arrivedAt: HERE }, TRAIN)).toBe(
      "2 guests are here. 1 is still to come.",
    );
    expect(standing({ ...TRAIN, arrivedAt: HERE })).toBe("1 guest is here.");
  });

  it("has a day's three figures, those who are late in gold", () => {
    const said = (...journeys: (typeof RAO_FLIGHT)[]) =>
      dayFigures(on(...journeys)).map(({ value, note, isLate }) => [value, note, isLate ?? false]);
    expect(said({ ...RAO_FLIGHT, arrivedAt: HERE }, { ...JOSHI_FLIGHT, lateBy: 40 })).toEqual([
      ["2", "Here", false],
      ["0", "Still to come", false],
      ["1", "Late", true],
    ]);
    expect(said(RAO_FLIGHT).at(-1)).toEqual(["0", "Late", false]);
  });

  it("names the day whose people nobody marked", () => {
    expect(behindWords("2027-02-11", [RAO_FLIGHT, TRAIN])).toBe("3 not marked on Thu 11 Feb");
  });

  it("opens one wedding's", () => {
    expect(arrivalsHref("w1")).toEqual({ pathname: "/guests/arrivals", params: { wedding: "w1" } });
  });
});

describe("one household", () => {
  const room = (number: string | null, kind = "Deluxe Room"): ArrivalRoom => ({
    ...{ hotel: "Lake Pavilion", kind, number, isConfirmed: true },
  });

  it("is read out with its time, its flight, its room and its car", () => {
    const [rao] = on({ ...RAO_FLIGHT, lateBy: 40 });
    expect(rao && arrivingSummary(rao)).toBe(
      "Rao family, 2. 11:20. 40 min late. 6E 2131 from Mumbai. " +
        "Room 214; Lake Suite, no number yet, Van 1",
    );
    const [joshi] = on({ ...JOSHI_FLIGHT, needsPickup: true });
    expect(joshi && arrivingSummary(joshi)).toContain("No car yet");
    const [here] = on({ ...JOSHI_FLIGHT, needsPickup: true, arrivedAt: HERE });
    expect(here && arrivingSummary(here)).toBe("Joshi family, 1. 10:40. Here. 6E2131 from Mumbai");
  });

  it("has its rooms by number, and by kind until the hotel gives one", () => {
    expect(roomWords([])).toBeNull();
    expect(roomWords([room("213"), room("214")])).toBe("Rooms 213 and 214");
    expect(roomWords([room(null), room(null)])).toBe("Deluxe Room, no number yet");
  });

  it("says since when it is here, on the wedding's clock", () => {
    expect(hereSince(RAO_FLIGHT)).toBeNull();
    expect(hereSince({ ...RAO_FLIGHT, arrivedAt: HERE })).toBe("10:52");
    const late = { ...RAO_FLIGHT, arrivedAt: "2027-02-12T19:05:00.000Z" };
    expect(hereSince(late)).toBe("00:35 on Sat 13 Feb");
  });
});

describe("a car's people", () => {
  it("counts those of it who are here, not the rest of their family", () => {
    const rides = [rideFixture({ people: [riderFixture(ANIL)] })];
    const seen = (journey: typeof RAO_FLIGHT, cars = carsFixture()) => {
      const [van] = carArrivals(FIRST_DAY, cars, on(journey));
      return seenWords(van?.parties ?? []);
    };
    expect(seen(RAO_FLIGHT)).toBe("0 of 2 here");
    expect(seen({ ...RAO_FLIGHT, arrivedAt: HERE }, carsFixture({ rides }))).toBe("1 of 1 here");
    const left = [riderFixture(ANIL), riderFixture(SUNITA, { standing: "not_coming" })];
    expect(seen(RAO_FLIGHT, carsFixture({ rides: [rideFixture({ people: left })] }))).toBe(
      "0 of 1 here",
    );
  });
});
