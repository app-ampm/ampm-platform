import {
  carLine,
  changeWords,
  outWords,
  rideLine,
  rideSummary,
  rideTitle,
  rideWhom,
  takenWords,
  tripCarFault,
  tripCarNames,
  tripCarStanding,
  tripCarSummary,
} from "./cars.format";
import { RAO_RIDE, rideFixture, riderFixture, VAN_1, VAN_2 } from "./cars.test-utils";
import { ANIL, SUNITA } from "../travel/travel.test-utils";

const own = { car: VAN_1, ride: RAO_RIDE };
const NONE = { rides: [], waiting: 0, isAmiss: false };

describe("a car and its rides in words (D-389)", () => {
  it("names a car by its driver, its seats and its plate", () => {
    expect(carLine(VAN_1)).toBe("Mahesh, 6 seats, RJ 27 AB 1201");
    expect(carLine({ ...VAN_2, driverName: null, seats: 1 })).toBe("1 seat");
  });

  it("says when it is out, past midnight too, and for whom", () => {
    expect(outWords(RAO_RIDE)).toBe("10:40 to 12:40");
    expect(outWords(rideFixture({ time: "23:30" }))).toBe("23:30 to 01:30");
    expect(rideTitle(own)).toBe("Van 1, 10:40");
    expect(rideWhom(RAO_RIDE)).toBe("Meets 2 people");
    expect(rideWhom(rideFixture({ direction: "departure", people: [riderFixture(ANIL)] }))).toBe(
      "Takes 1 person",
    );
    expect(takenWords(RAO_RIDE.people, VAN_1)).toBe("2 of 6 seats");
  });

  it("counts only those who still come, and says that somebody has to look again", () => {
    const people = [riderFixture(ANIL), riderFixture(SUNITA, { standing: "not_coming" })];
    expect(rideSummary({ car: VAN_1, ride: rideFixture({ people }) })).toBe(
      "Van 1, 10:40 to 12:40. Meets 1 person. Look again",
    );
    expect(rideSummary(own)).toBe("Van 1, 10:40 to 12:40. Meets 2 people");
  });

  it("says what became of somebody's journey", () => {
    expect(changeWords({ change: "off" })).toBe("Their journey is off");
    expect(changeWords({ change: "moved" })).toBe("Their journey moved");
    expect(changeWords({ change: null })).toBeNull();
  });

  it("has a ride's seats, whom it is for and when it is back in one line", () => {
    expect(rideLine(own)).toBe("2 of 6 seats. Meets 2 people, back at 12:40");
  });
});

describe("the cars of one flight", () => {
  const other = { car: VAN_2, ride: rideFixture({ carId: VAN_2.id }) };

  it.each([
    [{ ...NONE, waiting: 2 }, "No car yet", "No car yet"],
    [{ ...NONE, rides: [own], waiting: 1 }, "1 has no car", "Van 1, Mahesh, 1 has no car"],
    [{ ...NONE, rides: [own], waiting: 3 }, "3 have no car", "Van 1, Mahesh, 3 have no car"],
    [{ rides: [own], waiting: 1, isAmiss: true }, "Look again", "Van 1, Mahesh, Look again"],
    [{ ...NONE, rides: [own, other] }, null, "Van 1 and Van 2, Mahesh, Suresh"],
    [NONE, null, null],
  ])("says who meets them and what is still to do", (cars, fault, summary) => {
    expect(tripCarFault(cars)).toBe(fault);
    expect(tripCarSummary(cars)).toBe(summary);
  });

  it.each([
    [
      { ...NONE, rides: [own], waiting: 1 },
      { label: "1 has no car", tone: "danger" },
    ],
    [
      { ...NONE, rides: [own] },
      { label: "Ready", tone: "success" },
    ],
    [NONE, { label: "No car wanted", tone: "neutral" }],
  ])("says at the end of its line where it stands", (cars, standing) => {
    expect(tripCarStanding(cars)).toEqual(standing);
  });

  it("names a car that goes twice once", () => {
    const again = { car: VAN_1, ride: rideFixture({ id: "another", time: "15:30" }) };
    expect(tripCarNames({ rides: [own, again] })).toBe("Van 1");
  });
});
