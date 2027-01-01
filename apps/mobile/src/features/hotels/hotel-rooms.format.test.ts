import { SUITE } from "./hotel-page.fixtures";
import {
  roomCountText,
  roomFactsLine,
  roomMoreLines,
  roomSize,
  roomsPerSquare,
  roomsTitle,
  sleepsText,
  squareText,
} from "./hotel-rooms.format";

const COTTAGE = {
  ...SUITE,
  id: "cottage",
  name: "Garden Cottage",
  unitType: "cottage",
  roomCount: 8,
  maxOccupancy: 2,
  sizeSqm: 45,
  sizeSqft: 484,
  viewLabel: "garden view",
  bedConfiguration: "twin beds",
  facilities: null,
  description: null,
} as const;

describe("the rooms' title", () => {
  it("counts the rooms and who sleeps in them, only as far as the hotel said", () => {
    expect(roomsTitle({ rooms: [SUITE, COTTAGE], totalRooms: 84 })).toBe("32 rooms, sleeping 88");
    expect(roomsTitle({ rooms: [{ ...SUITE, maxOccupancy: null }], totalRooms: 84 })).toBe(
      "24 rooms",
    );
    expect(roomsTitle({ rooms: [], totalRooms: null })).toBe("Rooms");
  });
});

describe("the squares", () => {
  it("stand for as many rooms as keep the largest category within five lines", () => {
    const rooms = (count: number | null) => [{ ...SUITE, roomCount: count }];
    expect(
      [null, 60, 61, 300, 301, 600, 1200, 3000, 6000].map((n) => roomsPerSquare(rooms(n))),
    ).toEqual([1, 1, 5, 5, 10, 10, 20, 50, 100]);
    expect(squareText(1)).toBe("Each square is one room.");
    expect(squareText(5)).toBe("Each square is five rooms.");
  });
});

describe("a category in words", () => {
  it("says who sleeps in it, each and in all", () => {
    expect(sleepsText(SUITE)).toBe("3 each, 72 in all");
    expect(sleepsText({ ...SUITE, roomCount: null })).toBe("3 each");
    expect(sleepsText({ ...SUITE, maxOccupancy: null })).toBeNull();
  });

  it("counts in its own noun, and leads with the published size, figure and unit on one line", () => {
    expect(roomCountText(COTTAGE)).toBe("8 cottages");
    expect(roomCountText({ ...COTTAGE, roomCount: null })).toBeNull();
    expect(roomSize(COTTAGE)).toBe("484\u00A0sq\u00A0ft (45\u00A0m²)");
    expect(roomSize({ ...SUITE, sizeSqm: null })).toBeNull();
  });

  it("gives a phone one line of facts, dropping what is unknown", () => {
    expect(roomFactsLine({ ...COTTAGE, sizeSqm: null, sizeSqft: null })).toBe(
      "Each sleeps 2. Garden view, twin beds.",
    );
    expect(roomFactsLine({ ...SUITE, sizeSqm: null, maxOccupancy: null })).toBe("");
  });

  it("adds what kind it is where that is not a room, then the hotel's own words", () => {
    expect(roomMoreLines(COTTAGE)).toEqual(["Cottage"]);
    expect(roomMoreLines({ ...SUITE, unitType: "room" })).toEqual([
      "Corner suites facing Lake Pichola.",
      "Balcony, Mini-bar",
    ]);
  });
});
