import { countWithoutRoom, guestsWithoutRoom, linesOfRoom } from "./days-without-room";
import { boardFixture, FULL, LEFT, MEERA, ROHAN } from "./rooming.test-utils";

const before = (guestId: string, day = "2027-02-10") =>
  ({ roomId: FULL.id, guestId, end: "comes_before", day }) as const;
const after = (guestId: string) =>
  ({ roomId: FULL.id, guestId, end: "leaves_after", day: "2027-02-16" }) as const;
const groupsOf = (...daysWithoutRoom: (ReturnType<typeof before> | ReturnType<typeof after>)[]) =>
  guestsWithoutRoom(boardFixture({ daysWithoutRoom }));

describe("who has a night without a room (D-396)", () => {
  it("are together when they share the room and the day", () => {
    const groups = groupsOf(before(ROHAN.guestId), before(MEERA.guestId));
    expect(groups).toHaveLength(1);
    expect(countWithoutRoom(groups)).toBe("2 guests have a night without a room");
    expect(linesOfRoom(groups, FULL.id)).toEqual([
      "Rohan and Meera: they come on Wed 10 Feb, room 211 starts on Thu 11 Feb.",
    ]);
  });

  it("are counted once, however many ends of their stay are open", () => {
    const groups = groupsOf(before(ROHAN.guestId), after(ROHAN.guestId));
    expect(countWithoutRoom(groups)).toBe("1 guest has a night without a room");
    expect(linesOfRoom(groups, FULL.id)).toEqual([
      "Rohan Kapoor: comes on Wed 10 Feb, room 211 starts on Thu 11 Feb.",
      "Rohan Kapoor: goes home on Tue 16 Feb, room 211 ends on Mon 15 Feb.",
    ]);
    expect(linesOfRoom(groups, LEFT.id)).toEqual([]);
  });

  it("are left out once they are in another room, before the board is read again", () => {
    expect(groupsOf(before(LEFT.people[0]?.guestId ?? ""))).toEqual([]);
  });
});
