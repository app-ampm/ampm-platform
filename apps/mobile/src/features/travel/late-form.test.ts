import { checkLate, comesTo, draftFromLate, lateAbout, lateName, stillOn } from "./late-form";
import { GOING_HOME, JOSHI_FLIGHT, journeyFixture, RAO_FLIGHT, TRAIN } from "./travel.test-utils";

describe("a flight that comes at another time (D-390)", () => {
  it("opens on when it is expected now", () => {
    expect(draftFromLate(RAO_FLIGHT)).toEqual({ time: "10:40" });
    expect(draftFromLate({ ...RAO_FLIGHT, lateBy: 40 })).toEqual({ time: "11:20" });
    expect(draftFromLate(undefined)).toEqual({ time: "" });
  });

  it("wants a time, and says what it comes to", () => {
    expect(checkLate({ time: "" }).time).toBe("Enter a time, such as 19:30");
    expect(checkLate({ time: "11:20" }).time).toBeUndefined();
    const to = (time: string) => comesTo(RAO_FLIGHT, { time });
    expect(["11:20", "10:25", "10:40", "11:"].map(to)).toEqual([
      ...["40 min late", "15 min early", "On time", null],
    ]);
    expect(comesTo(TRAIN, { time: "11:20" })).toBeNull();
  });

  it("is about everybody on it who is not here yet", () => {
    const here = { ...RAO_FLIGHT, arrivedAt: "2027-02-12T05:22:00.000Z" };
    expect(stillOn({ journeys: [here, JOSHI_FLIGHT] })).toEqual([JOSHI_FLIGHT]);
    expect(stillOn(null)).toEqual([]);
    expect(lateAbout([GOING_HOME])).toBe("It was to leave at 19:05.");
    expect(lateAbout([RAO_FLIGHT, JOSHI_FLIGHT])).toBe(
      "It was to come at 10:40. A new time is for everybody on it who is not here yet: 3 people, 2 households.",
    );
  });

  it("goes by its number, and a drive by whose it is", () => {
    expect(lateName(RAO_FLIGHT)).toBe("6E 2131");
    expect(lateName(journeyFixture({ mode: "road", number: null }))).toBe("Rao family");
  });
});
