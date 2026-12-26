import { describe, expect, it } from "vitest";

import { arrivalCounts, expectedAt, lateFrom, lateWords } from "./arrivals";
import type { Journey, Traveller } from "./schemas";

const person = (name: string, standing: Traveller["standing"] = "coming"): Traveller => ({
  guestId: name,
  name,
  ageBand: "adult",
  standing,
});
const journey = (overrides: Partial<Journey>): Journey => ({
  id: "one",
  household: { id: "home", name: "Rao family" },
  direction: "arrival",
  mode: "flight",
  number: "6E 2131",
  from: "Mumbai",
  to: null,
  date: "2027-02-12",
  time: "10:40",
  lateBy: null,
  arrivedAt: null,
  needsPickup: true,
  notes: null,
  status: "planned",
  people: [person("Anil"), person("Sunita")],
  ...overrides,
});

describe("how late a flight is (D-390)", () => {
  it.each([
    ["10:40", "11:20", 40],
    ["23:30", "00:10", 40],
    ["10:40", "10:25", -15],
    ["00:10", "23:50", -20],
    ["10:40", "10:40", null],
    ["10:40", "08:40", -120],
    // Nothing comes three hours early: it is the next morning's.
    ["10:40", "07:40", 21 * 60],
  ])("%s, expected at %s", (time, now, late) => {
    expect(lateFrom(time, now)).toBe(late);
  });

  it("is said in hours and minutes", () => {
    expect(lateWords(40)).toBe("40 min late");
    expect(lateWords(90)).toBe("1 h 30 min late");
    expect(lateWords(-15)).toBe("15 min early");
  });

  it("is added to its own time, also over midnight and back", () => {
    const at = { date: "2027-02-12", time: "23:30" };
    expect(expectedAt({ ...at, lateBy: 40 })).toEqual({ date: "2027-02-13", time: "00:10" });
    expect(expectedAt({ ...at, time: "00:10", lateBy: -20 })).toEqual({
      ...{ date: "2027-02-11", time: "23:50" },
    });
    expect(expectedAt({ ...at, lateBy: null })).toEqual(at);
    expect(expectedAt({ ...at, time: null, lateBy: null })).toEqual({ ...at, time: null });
  });
});

describe("who is here", () => {
  it("counts people, each once, without those who do not come", () => {
    const here = journey({ arrivedAt: "2027-02-12T05:12:00.000Z", lateBy: 40 });
    const late = journey({ lateBy: 40, people: [person("Lata"), person("Nikhil", "not_coming")] });
    const early = journey({ lateBy: -15, people: [person("Omar")] });
    expect(arrivalCounts([here, late, early, journey({})])).toEqual({ here: 2, due: 3, late: 1 });
    expect(arrivalCounts([])).toEqual({ here: 0, due: 0, late: 0 });
  });
});
