import { describe, expect, it } from "vitest";

import type { Journey } from "./schemas";
import { stillTravelling, tripsOf } from "./trips";

const journey = (id: string, change: Partial<Journey> = {}): Journey => ({
  id,
  household: { id: `h-${id}`, name: id },
  direction: "arrival",
  mode: "flight",
  number: "6E 2131",
  from: "Mumbai",
  to: null,
  date: "2027-02-12",
  time: "13:05",
  lateBy: null,
  arrivedAt: null,
  needsPickup: false,
  notes: null,
  status: "planned",
  people: [],
  ...change,
});
const shape = (journeys: Journey[]) =>
  tripsOf(journeys).map((trip) => trip.journeys.map(({ id }) => id));

describe("tripsOf", () => {
  it("puts households on the same flight together, however its number is written", () => {
    expect(shape([journey("rao"), journey("kapoor", { number: "6e2131" })])).toEqual([
      ["kapoor", "rao"],
    ]);
  });

  it("keeps apart another day, another time and the way home", () => {
    const others = [
      journey("later", { time: "18:00" }),
      journey("home", { direction: "departure" }),
      journey("next day", { date: "2027-02-13", time: "09:00" }),
      journey("first"),
    ];
    expect(shape(others)).toEqual([["first"], ["home"], ["later"], ["next day"]]);
  });

  it("has each household's own drive, and a flight whose number nobody said", () => {
    const road = { mode: "road", number: null } as const;
    expect(shape([journey("a", road), journey("b", road)])).toEqual([["a"], ["b"]]);
    expect(shape([journey("a", { number: null }), journey("b", { number: null })])).toHaveLength(2);
  });

  it("has those without a time last on their day", () => {
    const unknown = journey("unknown", { time: null, number: null });
    const tomorrow = journey("tomorrow", { date: "2027-02-13" });
    expect(shape([tomorrow, unknown, journey("known")])).toEqual([
      ["known"],
      ["unknown"],
      ["tomorrow"],
    ]);
  });
});

describe("stillTravelling", () => {
  it("leaves out those who said no or left the list, and keeps those one may not know about", () => {
    const person = (name: string, standing: Journey["people"][number]["standing"]) =>
      ({ guestId: name, name, ageBand: "adult", standing }) as const;
    const people = [
      person("Asha", "coming"),
      person("Dev", "not_coming"),
      person("Tara", "gone"),
      person("Om", null),
      person("Ira", "maybe"),
    ];
    expect(stillTravelling({ people }).map(({ name }) => name)).toEqual(["Asha", "Om", "Ira"]);
  });
});
