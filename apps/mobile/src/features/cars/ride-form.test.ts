import type { Journey } from "@ampm/core";

import {
  ANIL,
  FIRST_DAY,
  GOING_HOME,
  JOSHI_FLIGHT,
  RAO_FLIGHT,
  SUNITA,
  TRAIN,
} from "../travel/travel.test-utils";
import { carsFixture, RAO_RIDE, rideFixture, riderFixture, VAN_1, VAN_2 } from "./cars.test-utils";
import {
  backWords,
  carChoices,
  checkRide,
  draftFromRide,
  lengthsWith,
  rideBody,
  whenFor,
} from "./ride-form";
import { changeOfRide, newRide, type RideSource, type RideTarget } from "./ride-target";
import { byHome, ridersToPick } from "./riders-to-pick";

const JOSHIS_WANT = { ...JOSHI_FLIGHT, needsPickup: true };
const JOURNEYS: readonly Journey[] = [RAO_FLIGHT, JOSHIS_WANT, TRAIN, GOING_HOME];
const NO_RIDES = carsFixture({ rides: [] });
const FLIGHT: RideTarget = {
  ...{ ride: null, direction: "arrival", day: FIRST_DAY },
  trip: [RAO_FLIGHT, JOSHIS_WANT],
};
const source = (over: Partial<RideSource> = {}): RideSource => ({
  ...{ target: FLIGHT, journeys: JOURNEYS, cars: NO_RIDES },
  ...over,
});
const names = (of: RideSource, direction = of.target?.direction ?? "arrival") =>
  ridersToPick(of, direction).map(({ name }) => name);

describe("whom a car may be sent for (D-389)", () => {
  it("has nobody who is here already, but for one who is in it (D-390)", () => {
    const here = { ...RAO_FLIGHT, arrivedAt: "2027-02-12T05:22:00.000Z" };
    const journeys = [here, JOSHIS_WANT];
    expect(names(source({ target: { ...FLIGHT, trip: journeys }, journeys }))).toEqual([
      "Nikhil Joshi",
    ]);
    const own = source({ target: changeOfRide(RAO_RIDE, journeys), journeys, cars: carsFixture() });
    expect(names(own)).toContain("Anil Rao");
  });

  it("has everybody on the flight who still comes, whoever asked for a car", () => {
    expect(names(source())).toEqual(["Anil Rao", "Sunita Rao", "Nikhil Joshi"]);
    const quiet = { ...FLIGHT, trip: [JOSHI_FLIGHT] };
    expect(names(source({ target: quiet, journeys: [JOSHI_FLIGHT, TRAIN] }))).toEqual([
      "Nikhil Joshi",
    ]);
  });

  it("has whoever else asked that day and has none, and leaves out who has a car", () => {
    const target = { ...FLIGHT, trip: [] };
    expect(names(source({ target }))).toEqual(["Anil Rao", "Sunita Rao", "Nikhil Joshi"]);
    expect(names(source({ target, cars: carsFixture() }))).toEqual(["Nikhil Joshi"]);
    expect(names(source({ target }), "departure")).toEqual([]);
  });

  it("puts those of the flight who are in another car last, and says which", () => {
    const picks = ridersToPick(source({ cars: carsFixture() }), "arrival");
    expect(picks.map(({ name, inCar }) => [name, inCar])).toEqual([
      ["Nikhil Joshi", null],
      ["Anil Rao", "Van 1"],
      ["Sunita Rao", "Van 1"],
    ]);
    expect(byHome(picks).map(({ household, people }) => [household.name, people.length])).toEqual([
      ["Joshi family", 1],
      ["Rao family", 2],
    ]);
  });

  it("keeps those of a ride who travel another day or on nothing now, and not who has said no", () => {
    const later = { ...RAO_FLIGHT, date: "2027-02-13", people: [ANIL] };
    const people = [
      riderFixture(ANIL, { change: "moved" }),
      riderFixture(SUNITA, { change: "off" }),
      riderFixture(
        { ...ANIL, guestId: SUNITA.guestId.replace("0102", "0109"), name: "Dev Rao" },
        {
          standing: "not_coming",
        },
      ),
    ];
    const ride = rideFixture({ people });
    const target = changeOfRide(ride, [later]);
    expect(target.day).toBe("2027-02-13");
    const picks = ridersToPick(source({ target, journeys: [later] }), "arrival");
    expect(picks.map(({ name, journey }) => [name, journey])).toEqual([
      ["Anil Rao", "6E 2131 from Mumbai, 10:40"],
      ["Sunita Rao", null],
    ]);
  });
});

describe("a new pickup", () => {
  it("is for those who asked, when they land, in the smallest free car that takes them", () => {
    const draft = draftFromRide(source());
    expect(draft).toMatchObject({ date: FIRST_DAY, time: "10:40", minutes: 120 });
    expect(draft.guestIds).toHaveLength(3);
    expect(draft.carId).toBe(VAN_1.id);
    const busy = carsFixture({ rides: [rideFixture({ time: "09:30", people: [] })] });
    expect(draftFromRide(source({ cars: busy })).carId).toBe(VAN_2.id);
    const small = carsFixture({ cars: [{ ...VAN_1, seats: 2 }], rides: [] });
    expect(draftFromRide(source({ cars: small })).carId).toBeNull();
  });

  it("ticks those without a car when nobody asked for one, and nobody when no flight was pressed", () => {
    const quiet = { ...FLIGHT, trip: [JOSHI_FLIGHT] };
    expect(draftFromRide(source({ target: quiet })).guestIds).toHaveLength(1);
    const none = draftFromRide(source({ target: { ...FLIGHT, trip: [] } }));
    expect(none).toMatchObject({ guestIds: [], carId: null, date: FIRST_DAY, time: "" });
  });

  it.each([
    [RAO_FLIGHT, { date: FIRST_DAY, time: "10:40" }],
    [TRAIN, { date: FIRST_DAY, time: "" }],
    [GOING_HOME, { date: "2027-02-15", time: "16:05" }],
    [
      { ...GOING_HOME, time: "01:20" },
      { date: "2027-02-14", time: "22:20" },
    ],
    [
      { ...GOING_HOME, mode: "train" as const },
      { date: "2027-02-15", time: "17:35" },
    ],
    [
      { ...GOING_HOME, mode: "road" as const },
      { date: "2027-02-15", time: "19:05" },
    ],
    // One that is late is met when it comes now (D-390).
    [
      { ...RAO_FLIGHT, time: "23:30", lateBy: 40 },
      { date: "2027-02-13", time: "00:10" },
    ],
  ])("is there as they land, and in good time before they leave", (journey, when) => {
    expect(whenFor(journey)).toEqual(when);
  });

  it("opens on the way somebody still waits", () => {
    const flight = { key: "a", journeys: [RAO_FLIGHT] };
    const home = { key: "b", journeys: [GOING_HOME] };
    const day = { date: FIRST_DAY, trips: { arrival: [flight], departure: [home] } };
    expect(newRide(null, day, NO_RIDES)).toEqual({ ...FLIGHT, trip: [] });
    expect(newRide(null, day, carsFixture()).direction).toBe("departure");
    expect(newRide(home, day, NO_RIDES)).toMatchObject({
      ...{ direction: "departure", day: GOING_HOME.date, trip: [GOING_HOME] },
    });
  });
});

describe("the form of a ride", () => {
  const change = source({ target: changeOfRide(RAO_RIDE, JOURNEYS), cars: carsFixture() });

  it("opens a ride as it is, without those who have said no", () => {
    const draft = draftFromRide(change);
    expect(rideBody(draft)).toEqual({
      ...{ carId: VAN_1.id, direction: "arrival", date: FIRST_DAY, time: "10:40", minutes: 120 },
      ...{ notes: null, guestIds: [ANIL.guestId, SUNITA.guestId] },
    });
  });

  it("says what is missing, and when a car is too small", () => {
    const draft = draftFromRide(change);
    const people = [ANIL, SUNITA];
    expect(checkRide(draft, { car: VAN_1, people })).toEqual({});
    expect(checkRide(draft, { car: { ...VAN_1, seats: 1 }, people })).toEqual({
      carId: "Van 1 has 1 seat, and these are 2",
    });
    const baby = [ANIL, { ...SUNITA, ageBand: "infant" as const }];
    expect(checkRide(draft, { car: { ...VAN_1, seats: 1 }, people: baby })).toEqual({});
    expect(
      checkRide({ ...draft, guestIds: [], date: "", time: "9" }, { car: null, people: [] }),
    ).toEqual({
      guestIds: "Tick who goes",
      date: "Choose the day",
      time: "Enter a time, such as 19:30",
      carId: "Choose a car",
    });
  });

  it("says which cars are out then, and not its own", () => {
    const draft = draftFromRide(change);
    const about = (own: typeof RAO_RIDE | null) =>
      carChoices(carsFixture(), draft, own).map(({ description }) => description);
    expect(about(null)).toEqual(["Mahesh. Out from 10:40 to 12:40 then", "Suresh"]);
    expect(about(RAO_RIDE)).toEqual(["Mahesh", "Suresh"]);
  });

  it("says when the car is back, and keeps a length of its own among the choices", () => {
    const draft = draftFromRide(change);
    expect(backWords(draft)).toBe("Back by 12:40");
    expect(backWords({ ...draft, time: "23:10" })).toBe("Back by 01:10 the next day");
    expect(backWords({ ...draft, time: "" })).toBe("Until it is back and can go again");
    expect(lengthsWith(75)).toContain(75);
    expect(lengthsWith(120).filter((each) => each === 120)).toHaveLength(1);
  });
});
