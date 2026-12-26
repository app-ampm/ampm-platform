import type { Trip } from "@ampm/core";

import {
  countOf,
  leftWords,
  pickupWords,
  timeWords,
  travelHref,
  travelStanding,
  tripSummary,
  whoWords,
} from "./travel.format";
import {
  JOSHI_FLIGHT,
  journeyFixture,
  RAO_FLIGHT,
  TRAIN,
  travelFixture,
  travellerFixture,
} from "./travel.test-utils";

const trip = (...journeys: Trip["journeys"][number][]): Trip => ({ key: "one", journeys });
const BOTH = trip(RAO_FLIGHT, JOSHI_FLIGHT);

describe("a journey in words", () => {
  it("says that nobody knows the time yet", () => {
    expect(timeWords(RAO_FLIGHT)).toBe("10:40");
    expect(timeWords(TRAIN)).toBe("No time yet");
  });

  it("opens the travel of one wedding", () => {
    expect(travelHref("w1")).toEqual({ pathname: "/guests/travel", params: { wedding: "w1" } });
    expect(travelHref()).toEqual({ pathname: "/guests/travel", params: {} });
  });
});

describe("who is on a flight", () => {
  it("names a family alone on it, and counts several", () => {
    expect(whoWords(trip(RAO_FLIGHT))).toBe("Rao family, 2");
    expect(whoWords(BOTH)).toBe("3 people, 2 households");
    expect(whoWords(trip())).toBe("");
  });

  it("counts only those who still come", () => {
    expect(countOf(BOTH.journeys)).toBe(3);
  });

  it("counts the seats of those who asked for a car", () => {
    expect(pickupWords(BOTH)).toBe("For 2");
    expect(pickupWords(trip(JOSHI_FLIGHT))).toBeNull();
  });

  it("says who does not come any more", () => {
    expect(leftWords(trip(RAO_FLIGHT))).toBeNull();
    expect(leftWords(BOTH)).toBe("Lata Joshi is not coming");
    const gone = journeyFixture({
      people: [
        travellerFixture("0501", "A", { standing: "gone" }),
        travellerFixture("0502", "B", { standing: "not_coming" }),
      ],
    });
    expect(leftWords(trip(gone))).toBe("2 are not coming");
  });

  it("is read out whole", () => {
    expect(tripSummary(BOTH)).toBe(
      "10:40. 6E 2131 from Mumbai. 3 people, 2 households. Pickup for 2. Lata Joshi is not coming",
    );
    expect(tripSummary(trip(TRAIN))).toBe("No time yet. Train 12963 from Delhi. Iyer, 1");
    expect(tripSummary(trip())).toBe("");
  });
});

describe("where the travel stands", () => {
  it.each([
    [travelFixture(), "4 guests have said how they come. 5 have not."],
    [
      travelFixture({ missing: { arrival: 1, departure: 0 } }),
      "4 guests have said how they come. 1 has not.",
    ],
    [travelFixture({ missing: { arrival: 0, departure: 3 } }), "4 guests have said how they come."],
    [travelFixture({ journeys: [TRAIN], missing: null }), "1 guest has said how they come."],
    [
      travelFixture({ journeys: [], missing: { arrival: 5, departure: 5 } }),
      "0 guests have said how they come. 5 have not.",
    ],
    [travelFixture({ journeys: [], missing: null }), "Nobody has said how they come yet"],
  ])("counts who has said how they come", (travel, words) => {
    expect(travelStanding(travel)).toBe(words);
  });
});
