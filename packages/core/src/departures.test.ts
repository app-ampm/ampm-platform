import { describe, expect, it } from "vitest";

import { departureCounts, departureOf, type Leaving } from "./departures";

const DAY = "2027-02-14";
const ELEVEN = "2027-02-14T05:30:00.000Z";
const SAID_AT = "2027-02-14T12:30:00.000Z";

const leaving = (known: Partial<Leaving>): Leaving => ({
  said: null,
  keysBackAt: [],
  homewardOn: null,
  ...known,
});

describe("whether a guest has left", () => {
  it("is what somebody of the team said, before anything else", () => {
    const said = { outcome: "left", at: SAID_AT, by: "Meera Rao" } as const;
    expect(departureOf(leaving({ said, keysBackAt: [null] }), DAY)).toEqual({
      standing: "left",
      at: SAID_AT,
      by: "Meera Rao",
    });
  });

  it("has no time for somebody who never came", () => {
    const said = { outcome: "never_came", at: SAID_AT, by: "Meera Rao" } as const;
    expect(departureOf(leaving({ said }), DAY)).toEqual({
      standing: "never_came",
      at: null,
      by: "Meera Rao",
    });
  });

  it("is so once every key is back", () => {
    expect(departureOf(leaving({ keysBackAt: [ELEVEN] }), DAY)).toEqual({
      standing: "left",
      at: ELEVEN,
      by: null,
    });
    expect(departureOf(leaving({ keysBackAt: [ELEVEN, null] }), DAY).standing).toBe("here");
  });

  it("waits for the flight AMPM knows of, until its day is over", () => {
    const known = leaving({ keysBackAt: [ELEVEN], homewardOn: DAY });
    expect(departureOf(known, DAY).standing).toBe("here");
    expect(departureOf(known, "2027-02-15").standing).toBe("left");
  });

  it("is never so by itself for somebody without a room", () => {
    expect(departureOf(leaving({ homewardOn: DAY }), "2027-03-01").standing).toBe("here");
  });
});

it("counts everybody once", () => {
  const person = { guestId: "g", name: "Rohan", ageBand: "adult", at: null, by: null } as const;
  const people = [
    { ...person, standing: "here" },
    { ...person, standing: "left" },
    { ...person, standing: "left" },
  ] as const;
  expect(departureCounts([{ people: [...people] }, { people: [] }])).toEqual({
    here: 1,
    left: 2,
    never_came: 0,
  });
});
