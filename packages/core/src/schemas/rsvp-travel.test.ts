import { describe, expect, it } from "vitest";

import {
  isTravelDay,
  RSVP_TRAVEL_ERRORS,
  rsvpTravel,
  rsvpTravelRequest,
  travelDaysOf,
} from "./rsvp-travel";

/* What a household says of its journey and its room (GR-05, D-387). */

const WEDDING = { dateFrom: "2027-02-12", dateTo: "2027-02-14" };
const FLIGHT = {
  mode: "flight",
  number: " 6e  2131 ",
  date: "2027-02-12",
  time: "13:05",
  needsPickup: true,
};
const faults = (body: object) =>
  rsvpTravel.safeParse(body).error?.issues.map(({ path, message }) => [path.join("."), message]);

describe("a guest's journey", () => {
  it("is as the ticket says it, and all of it may be left open", () => {
    expect(rsvpTravel.parse({ arrival: FLIGHT })).toEqual({
      arrival: { ...FLIGHT, number: "6E 2131" },
      departure: null,
      stay: null,
    });
    expect(rsvpTravel.parse({})).toEqual({ arrival: null, departure: null, stay: null });
  });

  it("has no number and no car when they drive", () => {
    expect(rsvpTravel.parse({ arrival: { ...FLIGHT, mode: "road" } }).arrival).toMatchObject({
      ...{ mode: "road", number: null, needsPickup: false, time: "13:05" },
    });
  });

  it("takes nobody home before they arrive, nor what only the team writes", () => {
    const departure = { ...FLIGHT, date: "2027-02-11" };
    expect(faults({ arrival: FLIGHT, departure })).toEqual([
      ["departure.date", RSVP_TRAVEL_ERRORS.leavesFirst],
    ]);
    expect(faults({ arrival: FLIGHT, departure: FLIGHT })).toBeUndefined();
    expect(faults({ arrival: { ...FLIGHT, notes: "Dadi" } })).toHaveLength(1);
  });

  it("is around the wedding: a month before it, and a month after", () => {
    expect(travelDaysOf("arrival", WEDDING)).toEqual({ first: "2027-01-13", last: "2027-02-14" });
    expect(travelDaysOf("departure", WEDDING)).toEqual({ first: "2027-02-12", last: "2027-03-16" });
    const days = ["2027-01-12", "2027-01-13", "2027-02-14", "2027-02-15"];
    expect(days.map((day) => isTravelDay(day, "arrival", WEDDING))).toEqual([
      ...[false, true, true, false],
    ]);
  });
});

describe("a room", () => {
  it("is needed or not, with their wishes", () => {
    const { stay } = rsvpTravel.parse({ stay: { needsRoom: "yes", wishes: "  " } });
    expect(stay).toEqual({ needsRoom: "yes", wishes: null });
    expect(faults({ stay: { needsRoom: "unknown" } })).toHaveLength(1);
  });
});

describe("what follows the reply", () => {
  it("says something at least", () => {
    expect(rsvpTravelRequest.safeParse({}).error?.issues[0]?.message).toBe(
      RSVP_TRAVEL_ERRORS.nothing,
    );
    expect(rsvpTravelRequest.safeParse({ stay: { needsRoom: "no" } }).success).toBe(true);
  });
});
