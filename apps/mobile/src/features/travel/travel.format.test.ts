import type { Trip } from "@ampm/core";

import {
  countOf,
  expectedWords,
  isLateNews,
  leftWords,
  newsOf,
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

describe("what is new of a flight on its day (D-390)", () => {
  const HERE = "2027-02-12T05:22:00.000Z";
  const labels = (...journeys: Trip["journeys"][number][]) =>
    newsOf(journeys).map(({ label, tone }) => `${label} (${tone})`);

  it("is nothing while all is as it was planned", () => {
    expect(labels(RAO_FLIGHT, JOSHI_FLIGHT)).toEqual([]);
  });

  it("is how late it is, until everybody on it is here", () => {
    const rao = { ...RAO_FLIGHT, lateBy: 40 };
    expect(labels(rao)).toEqual(["40 min late (danger)"]);
    expect(labels({ ...rao, lateBy: -15 })).toEqual(["15 min early (info)"]);
    expect(labels({ ...rao, arrivedAt: HERE }, { ...JOSHI_FLIGHT, lateBy: 40 })).toEqual([
      ...["40 min late (danger)", "2 of 3 here (success)"],
    ]);
    expect(labels({ ...rao, arrivedAt: HERE })).toEqual(["Here (success)"]);
  });

  it("is when it is expected now, with its day once that is another", () => {
    expect(expectedWords({ ...RAO_FLIGHT, lateBy: 40 })).toBe("11:20");
    expect(expectedWords({ ...RAO_FLIGHT, time: "23:30", lateBy: 40 })).toBe("00:10 on Sat 13 Feb");
    expect(expectedWords(TRAIN)).toBeNull();
  });

  it("is told from the evening before to the morning after", () => {
    const told = (today: string, over = {}) => isLateNews({ ...RAO_FLIGHT, ...over }, today);
    expect(
      ["2027-02-10", "2027-02-11", "2027-02-13", "2027-02-14"].map((day) => told(day)),
    ).toEqual([false, true, true, false]);
    expect(told("2027-02-12", { time: null })).toBe(false);
    expect(told("2027-02-12", { arrivedAt: HERE })).toBe(false);
  });
});

describe("who is on a flight", () => {
  it("names the families on it, and counts them once there are many", () => {
    expect(whoWords(trip(RAO_FLIGHT))).toBe("Rao family, 2");
    expect(whoWords(BOTH)).toBe("Rao family and Joshi family, 3");
    expect(whoWords(trip(RAO_FLIGHT, JOSHI_FLIGHT, TRAIN))).toBe("Rao family and 2 more homes, 4");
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
      "10:40. 6E 2131 from Mumbai. Rao family and Joshi family, 3. Pickup for 2. Lata Joshi is not coming",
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
