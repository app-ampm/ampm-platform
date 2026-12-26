import { describe, expect, it } from "vitest";

import { backAt, needsLook, ridesMeet, seatsNeeded } from "./rides";
import { carRequest, rideRequest } from "./schemas";

/* The cars of a wedding and their rides (D-388). */

const FRIDAY = "2027-02-12";
const at = (time: string, minutes = 120, date = FRIDAY) => ({ date, time, minutes });

describe("a car that is out", () => {
  it("is back the next morning when it leaves late", () => {
    expect(backAt(at("13:05"))).toEqual({ date: FRIDAY, time: "15:05" });
    expect(backAt(at("23:10"))).toEqual({ date: "2027-02-13", time: "01:10" });
  });

  it("can go again the minute it is back, and not before", () => {
    expect(ridesMeet(at("13:05"), at("15:05"))).toBe(false);
    expect(ridesMeet(at("13:05"), at("15:04"))).toBe(true);
    expect(ridesMeet(at("15:04"), at("13:05"))).toBe(true);
    expect(ridesMeet(at("13:05", 600), at("14:00", 30))).toBe(true);
  });

  it("is still out after midnight", () => {
    expect(ridesMeet(at("23:10"), at("01:00", 60, "2027-02-13"))).toBe(true);
    expect(ridesMeet(at("23:10"), at("01:10", 60, "2027-02-13"))).toBe(false);
    expect(ridesMeet(at("13:05"), at("13:05", 120, "2027-02-13"))).toBe(false);
  });
});

describe("somebody in a car", () => {
  it("takes a seat, but for a baby", () => {
    const people = [{ ageBand: "adult" }, { ageBand: "child" }, { ageBand: "infant" }] as const;
    expect(seatsNeeded(people)).toBe(2);
  });

  it("is looked at again when they stay away, or their journey is not the one it was", () => {
    expect(needsLook({ standing: "coming", change: null })).toBe(false);
    expect(needsLook({ standing: null, change: null })).toBe(false);
    expect(needsLook({ standing: "not_coming", change: null })).toBe(true);
    expect(needsLook({ standing: "coming", change: "moved" })).toBe(true);
  });
});

describe("what the team writes down", () => {
  const VAN = { name: "Van 3", seats: 12, registration: "rj 27  ab 1234", driverName: "Suresh" };
  const RIDE = {
    ...{ carId: "0196a0b0-0000-7000-8000-00000000c001", direction: "arrival", notes: "" },
    ...{ date: FRIDAY, time: "13:05", minutes: 120 },
    guestIds: ["0196a0b0-0000-7000-8000-00000000a001"],
  };

  it("is a car with its plate as it is read, and the driver's number in full", () => {
    expect(carRequest.parse({ ...VAN, driverPhone: "98765 00001" })).toEqual({
      ...{ name: "Van 3", seats: 12, registration: "RJ 27 AB 1234" },
      ...{ driverName: "Suresh", driverPhone: "+919876500001" },
    });
    expect(carRequest.safeParse({ ...VAN, driverPhone: "98765" }).success).toBe(false);
    expect(carRequest.safeParse({ ...VAN, seats: 0, driverPhone: "" }).success).toBe(false);
  });

  it("is a ride with somebody on it, each named once", () => {
    expect(rideRequest.parse(RIDE)).toMatchObject({ notes: null, minutes: 120 });
    const [guest = ""] = RIDE.guestIds;
    expect(rideRequest.safeParse({ ...RIDE, guestIds: [] }).success).toBe(false);
    expect(rideRequest.safeParse({ ...RIDE, guestIds: [guest, guest] }).success).toBe(false);
    expect(rideRequest.safeParse({ ...RIDE, minutes: 5 }).success).toBe(false);
    expect(rideRequest.safeParse({ ...RIDE, time: "1 pm" }).success).toBe(false);
  });
});
