import { describe, expect, it } from "vitest";

import {
  roomPeopleRequest,
  roomsAddRequest,
  roomStayFaults,
  roomUpdateRequest,
} from "./rooming.js";

const ID = "0192f3a0-7d3e-7b1a-9c2f-000000000001";
const OTHER = "0192f3a0-7d3e-7b1a-9c2f-000000000002";

describe("roomStayFaults", () => {
  it("accepts one night and refuses none, or more than anybody stays", () => {
    const checkIn = "2027-02-12";
    expect(roomStayFaults({ checkIn, checkOut: "2027-02-13" })).toEqual([]);
    expect(roomStayFaults({ checkIn, checkOut: checkIn })[0]?.message).toContain("first night");
    expect(roomStayFaults({ checkIn, checkOut: "2027-02-11" })).toHaveLength(1);
    expect(roomStayFaults({ checkIn, checkOut: "2027-08-12" })[0]?.message).toContain("at most");
  });
});

describe("what a request for the board may say", () => {
  const room = {
    ...{ categoryId: ID, checkIn: "2027-02-12", checkOut: "2027-02-13", extraBeds: 0 },
    ...{ wing: " Lake wing ", floor: "", isStepFree: false, isApart: false },
    ...{ keptFor: null, notes: null },
  };

  it("takes a number that is not known yet, and trims what was typed", () => {
    expect(roomsAddRequest.parse({ ...room, numbers: ["12 ", null, ""] })).toMatchObject({
      wing: "Lake wing",
      floor: null,
      numbers: ["12", null, null],
    });
    expect(roomsAddRequest.safeParse({ ...room, numbers: [] }).success).toBe(false);
  });

  it("changes something, and nobody else's field", () => {
    expect(roomUpdateRequest.parse({ number: null })).toEqual({ number: null });
    expect(roomUpdateRequest.safeParse({}).success).toBe(false);
    expect(roomUpdateRequest.safeParse({ status: "confirmed" }).success).toBe(false);
  });

  it("names each guest once, and moves nobody unless it says so", () => {
    expect(roomPeopleRequest.parse({ guestIds: [ID, OTHER] }).isMove).toBe(false);
    expect(roomPeopleRequest.safeParse({ guestIds: [ID, ID] }).success).toBe(false);
  });
});
