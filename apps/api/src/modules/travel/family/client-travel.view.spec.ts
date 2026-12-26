import type { ClientHouseholdDetail, Journey, Traveller } from "@ampm/core";
import { describe, expect, it } from "vitest";

import { toClientHouseholdTravel, toClientTravelNumbers } from "./client-travel.view.js";

/* What a wedding's family reads of its guests' journeys (D-391). Every name is made up. */

const HERE = "2027-02-12T05:22:00.000Z";
const person = (guestId: string, extra: Partial<Traveller> = {}): Traveller => ({
  ...{ guestId, name: `Guest ${guestId}`, ageBand: "adult", standing: "coming" },
  ...extra,
});
const journey = (id: string, extra: Partial<Journey> = {}): Journey => ({
  ...{ id, household: { id: "rao", name: "Rao family" }, direction: "arrival", mode: "flight" },
  ...{ number: "6E 2131", from: "Mumbai", to: "Udaipur", date: "2027-02-12", time: "23:30" },
  ...{ lateBy: null, arrivedAt: null, needsPickup: true, notes: "Six suitcases" },
  ...{ status: "planned", people: [person("a"), person("b")] },
  ...extra,
});
const HOME = { direction: "departure", from: "Udaipur", to: null, mode: "road" } as const;

describe("the journeys in numbers", () => {
  it("counts who told, who is here, and each day, without those who have said no since", () => {
    const numbers = toClientTravelNumbers(
      [
        journey("1", { arrivedAt: HERE }),
        journey("2", { people: [person("c"), person("d", { standing: "not_coming" })] }),
        journey("3", { ...HOME, date: "2027-02-15", people: [person("a")] }),
        journey("4", { ...HOME, date: "2027-02-16", people: [person("d", { standing: "gone" })] }),
      ],
      5,
    );
    expect(numbers).toEqual({
      ...{ told: 3, untold: 5, here: 2 },
      days: [
        { date: "2027-02-12", arriving: 3, leaving: 0 },
        { date: "2027-02-15", arriving: 0, leaving: 1 },
      ],
    });
  });

  it("has a flight that is late on the day it comes now", () => {
    const { days } = toClientTravelNumbers([journey("1", { lateBy: 40 })], 0);
    expect(days).toEqual([{ date: "2027-02-13", arriving: 2, leaving: 0 }]);
  });
});

describe("one household's journeys", () => {
  const guest = (id: string, reply: "coming" | "not_coming" | "waiting") => ({
    ...{ id, name: `Guest ${id}`, answers: [{ id: "sangeet", name: "Sangeet", reply }] },
  });
  const home = (...guests: ClientHouseholdDetail["guests"]) => ({ guests });
  const RAOS = home(guest("a", "coming"), guest("b", "coming"));

  it("has when they are expected and who of it is on each, and nothing the team keeps", () => {
    const other = person("z");
    const travel = toClientHouseholdTravel(RAOS, [
      journey("1", { lateBy: 40, people: [person("a"), other] }),
      journey("2", { ...HOME, time: null }),
    ]);
    expect(travel.journeys).toEqual([
      {
        ...{ id: "1", direction: "arrival", mode: "flight", city: "Mumbai", isHere: false },
        ...{ date: "2027-02-13", time: "00:10", people: ["Guest a"] },
      },
      {
        ...{ id: "2", direction: "departure", mode: "road", city: null, isHere: false },
        ...{ date: "2027-02-12", time: null, people: ["Guest a", "Guest b"] },
      },
    ]);
    expect(JSON.stringify(travel)).not.toMatch(/2131|suitcase|lateBy|needsPickup/);
  });

  it("stands where everybody of it who comes does", () => {
    const standing = (household: ReturnType<typeof home>, ...journeys: Journey[]) =>
      toClientHouseholdTravel(household, journeys).standing;
    const alone = { people: [person("a")] };
    expect(standing(RAOS)).toBe("waiting");
    expect(standing(RAOS, journey("1", alone))).toBe("waiting");
    expect(standing(RAOS, journey("1", { ...HOME }))).toBe("waiting");
    expect(standing(RAOS, journey("1"))).toBe("told");
    const [first, second] = [
      journey("1", { ...alone, arrivedAt: HERE }),
      { people: [person("b")] },
    ];
    expect(standing(RAOS, first, journey("2", second))).toBe("told");
    expect(standing(RAOS, first, journey("2", { ...second, arrivedAt: HERE }))).toBe("here");
    // Whoever has not said that they come is not waited for.
    expect(standing(home(guest("a", "coming"), guest("b", "waiting")), first)).toBe("here");
    expect(standing(home(guest("a", "not_coming")), journey("1"))).toBe("nobody");
  });
});
