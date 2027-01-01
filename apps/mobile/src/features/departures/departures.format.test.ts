import type { LeavingHome } from "@ampm/core";

import { carsFixture, riderFixture, rideFixture } from "../cars/cars.test-utils";
import { ANIL, GOING_HOME, SUNITA } from "../travel/travel.test-utils";
import {
  behindWords,
  carFault,
  dayFigures,
  departuresHref,
  departuresStanding,
  keyWords,
  leavingSummary,
  personWords,
  saidWords,
  standingWord,
} from "./departures.format";
import {
  DAY_BEFORE,
  HOME_DAY,
  JOSHIS,
  LEFT_AT,
  leavingPerson,
  RAOS,
} from "./departures.test-utils";
import { leavingDays, leavingOn, leftBehind, matches } from "./leaving";

const LEFT = { standing: "left", at: LEFT_AT, by: "Hanna Roy" } as const;
const NEVER = { standing: "never_came", at: null, by: "Hanna Roy" } as const;
const people = (
  home: LeavingHome,
  ...said: Parameters<typeof leavingPerson>[1][]
): LeavingHome => ({
  ...home,
  people: home.people.map((person, at) => leavingPerson(person, said[at])),
});
const on = (homes: readonly LeavingHome[], cars = carsFixture({ rides: [] })) =>
  leavingOn(HOME_DAY, { homes, journeys: [GOING_HOME], cars });
const theRaos = (...said: Parameters<typeof leavingPerson>[1][]) => {
  const [first] = on([people(RAOS, ...said)]);
  if (!first) throw new Error("they are not on the day");
  return first;
};

describe("where the departures stand (D-424)", () => {
  it("counts who has left of all who go home", () => {
    const standing = (...homes: LeavingHome[]) => departuresStanding({ homes });
    expect(standing()).toBe("Nobody is known to go home yet");
    expect(standing(RAOS, JOSHIS)).toBe("Nobody has left yet. 3 are still to leave.");
    expect(standing(people(RAOS, LEFT, LEFT), JOSHIS)).toBe(
      "2 guests have left. 1 is still to leave.",
    );
    expect(standing(people(RAOS, LEFT, NEVER))).toBe("Everybody has gone home.");
  });

  it("has a day's figures, with those who never came once there are any", () => {
    const said = (...homes: LeavingHome[]) =>
      dayFigures(on(homes)).map(({ value, note }) => `${value} ${note}`);
    expect(said(RAOS, JOSHIS)).toEqual(["0 Left", "3 Still to leave"]);
    expect(said(people(RAOS, LEFT, NEVER))).toEqual(["1 Left", "0 Still to leave", "1 Never came"]);
  });

  it("names the last day before this one with somebody still here", () => {
    const early = { ...RAOS, date: DAY_BEFORE };
    expect(leftBehind([JOSHIS], HOME_DAY)).toBeNull();
    const behind = leftBehind([early, { ...JOSHIS, date: "2027-02-12" }], HOME_DAY);
    expect(behind && behindWords(behind)).toBe("2 still here from Sun 14 Feb");
    expect(leftBehind([people(early, LEFT, NEVER)], HOME_DAY)).toBeNull();
  });

  it("opens one wedding's", () => {
    const params = { wedding: "w1" };
    expect(departuresHref("w1")).toEqual({ pathname: "/guests/departures", params });
  });
});

describe("one household that goes home", () => {
  it("is read out with its flight, its room and its car", () => {
    const riders = [riderFixture(ANIL), riderFixture(SUNITA)];
    const ride = rideFixture({ direction: "departure", date: HOME_DAY, people: riders });
    const [raos] = on([RAOS], carsFixture({ rides: [ride] }));
    expect(raos && leavingSummary(raos)).toBe(
      "Rao family, 2. 19:05. 6E 2132 to Mumbai. Room 214, Van 1",
    );
    const [joshis] = on([JOSHIS]);
    expect(joshis && leavingSummary(joshis)).toBe(
      "Joshi family, 1. Nobody wrote down how they go home. Room 215",
    );
  });

  it("says how far it is, and no longer asks after a car once all have gone", () => {
    expect(standingWord(theRaos())).toBeNull();
    expect(standingWord(theRaos(LEFT))?.label).toBe("1 of 2 gone");
    expect(standingWord(theRaos(LEFT, NEVER))?.label).toBe("Left 10:52");
    expect(standingWord(theRaos(NEVER, NEVER))?.label).toBe("Never came");
    const [asked] = leavingOn(HOME_DAY, {
      homes: [RAOS],
      journeys: [{ ...GOING_HOME, needsPickup: true }],
      cars: carsFixture({ rides: [] }),
    });
    expect(asked && carFault(asked)).toBe("No car yet");
    expect(asked && carFault({ ...asked, here: [] })).toBeNull();
  });

  it("stands after those who are still here once it has gone", () => {
    const names = (...homes: LeavingHome[]) => on(homes).map(({ home }) => home.household.name);
    expect(names(JOSHIS, RAOS)).toEqual(["Rao family", "Joshi family"]);
    expect(names(people(RAOS, LEFT, LEFT), JOSHIS)).toEqual(["Joshi family", "Rao family"]);
    expect(leavingDays([RAOS, { ...JOSHIS, date: DAY_BEFORE }])).toEqual([
      { date: DAY_BEFORE },
      { date: HOME_DAY },
    ]);
  });

  it("is found by a name, a room or where it goes", () => {
    const raos = theRaos();
    for (const words of ["rao", "sunita", "214", "6e2132", "mumbai"]) {
      expect(matches(raos, words)).toBe(true);
    }
    expect(matches(raos, "joshi")).toBe(false);
  });

  it("says of each guest who said so, or that their room did", () => {
    expect(personWords(leavingPerson(ANIL), HOME_DAY)).toBe("Still to leave");
    expect(personWords(leavingPerson(ANIL, LEFT), HOME_DAY)).toBe("Left 10:52, Hanna Roy");
    expect(personWords(leavingPerson(ANIL, NEVER), HOME_DAY)).toBe("Never came, Hanna Roy");
    const byRoom = leavingPerson(ANIL, { ...LEFT, by: null });
    expect(personWords(byRoom, DAY_BEFORE)).toBe(
      "Left 10:52 on Mon 15 Feb, as their room was checked out",
    );
    const [room] = RAOS.rooms ?? [];
    expect(room && keyWords(room, HOME_DAY)).toBe("Not checked out yet");
    expect(room && keyWords({ ...room, keyBackAt: LEFT_AT }, HOME_DAY)).toBe("Checked out 10:52");
  });

  it("says what was done, and to how many", () => {
    expect(saidWords("Rao family", "left", { count: 2, of: 2 })).toBe("Rao family: left");
    expect(saidWords("Rao family", "never_came", { count: 1, of: 2 })).toBe(
      "Rao family, 1 person: never came",
    );
    expect(saidWords("Rao family", null, { count: 2, of: 2 })).toBe("Rao family: still here");
  });
});
