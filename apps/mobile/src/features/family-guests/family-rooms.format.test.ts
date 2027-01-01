import {
  hasRooms,
  householdRoomRows,
  kindRows,
  roomlessLines,
  roomsLine,
} from "./family-rooms.format";
import { KAPOOR_ROOMS, ROOM_NUMBERS } from "./family-guests.fixtures";

const rooms = (held: number, given: number) => ({ held, given });

describe("what a family reads of its guests' rooms (CP-31, CP-32, D-385)", () => {
  it("has something to say once a hotel holds rooms, or somebody has one", () => {
    expect(hasRooms(rooms(0, 0))).toBe(false);
    expect(hasRooms(rooms(20, 0))).toBe(true);
    expect(hasRooms(rooms(0, 2))).toBe(true);
  });

  it.each([
    [
      { held: 120, given: 0, guests: 0, children: 0 },
      "120 rooms held for your guests. None is given out yet.",
    ],
    [
      { held: 120, given: 96, guests: 231, children: 12 },
      "96 of 120 given out, to 231 people. 12 of them are children.",
    ],
    [
      { held: 1, given: 1, guests: 3, children: 1 },
      "1 of 1 given out, to 3 people. 1 of them is a child.",
    ],
    // Kept for the couple, with nobody in it yet.
    [{ held: 9, given: 1, guests: 0, children: 0 }, "1 of 9 given out."],
    // More than were held: some were booked room by room.
    [{ held: 10, given: 12, guests: 20, children: 0 }, "12 rooms given out, to 20 people."],
  ])("says how far they are: %o", (numbers, line) => {
    expect(roomsLine(numbers)).toBe(line);
  });

  it("says who has none", () => {
    expect(roomlessLines({ waiting: 0, elsewhere: 0 })).toEqual([]);
    expect(roomlessLines({ waiting: 20, elsewhere: 1 })).toEqual([
      "20 people have no room yet. Our hospitality team is on it.",
      "1 person sleeps somewhere else.",
    ]);
    expect(roomlessLines({ waiting: 1, elsewhere: 2 })).toEqual([
      "1 person has no room yet. Our hospitality team is on it.",
      "2 people sleep somewhere else.",
    ]);
  });

  it("names the hotel of a kind only where there are more", () => {
    const [deluxe] = ROOM_NUMBERS.kinds;
    expect(kindRows(ROOM_NUMBERS.kinds)[0]).toMatchObject({ value: "2 of 35 given out" });
    expect(kindRows(ROOM_NUMBERS.kinds)[0]?.detail).toBeUndefined();
    const apart = { hotel: "Fort House", name: "Twin", held: 0, given: 2 };
    expect(kindRows([...(deluxe ? [deluxe] : []), apart])[1]).toMatchObject({
      value: "2 given out",
      detail: "Fort House",
    });
  });

  it("has a household's rooms with its people and nights", () => {
    expect(householdRoomRows(KAPOOR_ROOMS.rooms)).toEqual([
      {
        key: KAPOOR_ROOMS.rooms[0]?.id,
        title: "Lake-view suite, The Lake Pavilion",
        line: "Meera Kapoor and Rohan Kapoor. 11 to 15 February 2027, 4 nights",
      },
    ]);
  });
});
