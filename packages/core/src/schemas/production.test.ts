import { describe, expect, it } from "vitest";

import {
  artistCreateRequest,
  artistFileUploadQuery,
  artistUpdateRequest,
  productionItemMoveRequest,
  slotFault,
} from "./production";

const NINE = "2027-02-13T15:30:00.000Z";
const TEN = "2027-02-13T16:30:00.000Z";
const ID = "0192f1a0-0000-7000-8000-000000000001";

describe("slotFault", () => {
  it("asks for a start before an end, and for an end after the start", () => {
    expect(slotFault(null, null)).toBeUndefined();
    expect(slotFault(NINE, null)).toBeUndefined();
    expect(slotFault(NINE, TEN)).toBeUndefined();
    expect(slotFault(null, TEN)).toBe("Say when it starts too");
    expect(slotFault(TEN, NINE)).toBe("It ends before it starts");
    expect(slotFault(NINE, NINE)).toBe("It ends before it starts");
  });
});

describe("what is sent about an act", () => {
  const act = {
    functionId: ID,
    performance: " Shehnai, live ",
    artistName: "  ",
    vendorOptionId: null,
    startsAt: null,
    endsAt: null,
    hospitality: null,
    travel: null,
  };

  it("may have nobody yet, and says what is performed", () => {
    expect(artistCreateRequest.parse(act)).toMatchObject({
      performance: "Shehnai, live",
      artistName: null,
    });
    expect(artistCreateRequest.safeParse({ ...act, performance: " " }).success).toBe(false);
  });

  it("never takes what it is paid along with the rest", () => {
    const fee = { minor: 100, currency: "INR" };
    expect(artistCreateRequest.safeParse({ ...act, fee }).success).toBe(false);
    expect(artistUpdateRequest.safeParse({ fee }).success).toBe(false);
    expect(artistUpdateRequest.safeParse({}).success).toBe(false);
  });

  it("says of a file whether it is the rider", () => {
    expect(artistFileUploadQuery.parse({ title: "Rider", isRider: "true" }).isRider).toBe(true);
    expect(artistFileUploadQuery.parse({ title: "Songs", isRider: "false" }).isRider).toBe(false);
    expect(artistFileUploadQuery.safeParse({ title: "Songs", isRider: "yes" }).success).toBe(false);
  });
});

it("moves a thing with the version it was seen at, and when it really happened", () => {
  const move = { status: "tested", version: 3, happenedAt: NINE };
  expect(productionItemMoveRequest.parse(move)).toEqual(move);
  expect(productionItemMoveRequest.safeParse({ status: "tested" }).success).toBe(false);
});
