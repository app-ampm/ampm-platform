import { KAPOOR_TRAVEL, TRAVEL_NUMBERS } from "./family-guests.fixtures";
import {
  dayRows,
  hasTravel,
  householdJourneyRows,
  TRAVEL_STANDINGS,
  travelLine,
  untoldLine,
} from "./family-travel.format";

const standing = (told: number, here: number) => ({ told, here });

describe("what a family reads of how its guests travel (CP-31, CP-32, D-391)", () => {
  it("has something to say once somebody told how they come or go home", () => {
    expect(hasTravel({ told: 0, days: [] })).toBe(false);
    expect(hasTravel({ told: 2, days: [] })).toBe(true);
    expect(hasTravel({ told: 0, days: [{ date: "2027-02-15", arriving: 0, leaving: 2 }] })).toBe(
      true,
    );
  });

  it.each([
    [0, 0, "Nobody has said how they come yet."],
    [1, 0, "1 person has said how they come."],
    [184, 0, "184 people have said how they come."],
    [184, 142, "142 people are here. 42 are still to come."],
    [2, 1, "1 person is here. 1 is still to come."],
    [184, 184, "184 people are here."],
  ])("says how far %d who told are, of whom %d are here", (told, here, line) => {
    expect(travelLine(standing(told, here))).toBe(line);
  });

  it("says who has still to tell, and who asks them", () => {
    expect(untoldLine({ untold: 0 })).toBeNull();
    expect(untoldLine({ untold: 1 })).toBe("1 person hasn’t said yet. Our RSVP team asks them.");
    expect(untoldLine({ untold: 52 })).toBe("52 people haven’t said yet. Our RSVP team asks them.");
  });

  it("has a line for each day", () => {
    expect(dayRows(TRAVEL_NUMBERS.days).map(({ label, value }) => `${label}: ${value}`)).toEqual([
      "Thursday 11: 7 come",
      "Friday 12: 4 come, 1 goes home",
      "Monday 15: 10 go home",
    ]);
    const intoMarch = [...TRAVEL_NUMBERS.days, { date: "2027-03-01", arriving: 0, leaving: 2 }];
    expect(dayRows(intoMarch).map(({ label }) => label)).toEqual([
      ...["Thursday 11 February", "Friday 12 February", "Monday 15 February", "Monday 1 March"],
    ]);
  });
});

describe("one household's journeys", () => {
  it("have their day, their time, what they come by and who is on them", () => {
    const rows = householdJourneyRows(KAPOOR_TRAVEL, 4);
    expect(rows.map(({ title, line }) => [title, line])).toEqual([
      ["They come Thursday 11 February, 10:40 am", "Flight from Mumbai. Meera Kapoor. Here"],
      ["They go home Monday 15 February", "By road. Meera Kapoor and Rohan Kapoor"],
    ]);
  });

  it("say that all of them are on it, rather than each name", () => {
    const [, home] = KAPOOR_TRAVEL.journeys;
    if (!home) throw new Error("the way home");
    const together = { ...home, people: ["Meera", "Rohan", "Aarav", "Kamla"] };
    const lineOf = (inHousehold: number) =>
      householdJourneyRows({ standing: "told", journeys: [together] }, inHousehold)[0]?.line;
    expect([lineOf(4), lineOf(5)]).toEqual([
      "By road. All four",
      "By road. Meera, Rohan, Aarav and Kamla",
    ]);
  });

  it("say once that all of them are here", () => {
    const [coming] = householdJourneyRows({ ...KAPOOR_TRAVEL, standing: "here" }, 4);
    expect(coming?.line).toBe("Flight from Mumbai. Meera Kapoor");
    expect(TRAVEL_STANDINGS.here?.label).toBe("They’re here");
    expect([TRAVEL_STANDINGS.told, TRAVEL_STANDINGS.nobody]).toEqual([null, null]);
  });
});
