import {
  changeWords,
  givenListWords,
  listNotes,
  listStanding,
  sizeWords,
  takenWords,
} from "./rooming-lists.format";
import { GIVEN, listFixture, TAKEN } from "./rooming-lists.test-utils";

const NOW = new Date(2027, 1, 5);
const SAME = { added: 0, changed: 0, gone: 0 };

describe("the words of a hotel's list (AC-30.4, D-385)", () => {
  it("counts its rooms and guests, one of each alone", () => {
    expect(sizeWords({ rooms: 12, guests: 31 })).toBe("12 rooms, 31 guests");
    expect(sizeWords({ rooms: 1, guests: 1 })).toBe("1 room, 1 guest");
  });

  it.each([
    [SAME, null],
    [{ ...SAME, added: 1 }, "1 room added"],
    [{ added: 4, changed: 2, gone: 0 }, "4 rooms added, 2 changed"],
    [{ added: 0, changed: 1, gone: 3 }, "1 room changed, 3 gone"],
  ])("says what changed: %o", (changes, words) => {
    expect(changeWords(changes)).toBe(words);
  });

  it("knows whether the hotel has the right one", () => {
    expect(listStanding(listFixture())).toMatchObject({ label: "Not given yet", detail: null });
    const given = listFixture({ given: [GIVEN], since: SAME });
    expect(listStanding(given)).toEqual({
      tone: "success",
      label: "The hotel has it",
      detail: null,
    });
    const since = { added: 4, changed: 2, gone: 0 };
    expect(listStanding({ ...given, since })).toEqual({
      tone: "danger",
      label: "Out of date",
      detail: "4 rooms added, 2 changed since.",
    });
  });

  it("names the last one given and who took one", () => {
    expect(givenListWords(listFixture(), NOW)).toBeNull();
    expect(givenListWords(listFixture({ given: [GIVEN] }), NOW)).toBe(
      "12 rooms, 31 guests on 2 February, to Reservations",
    );
    expect(takenWords(TAKEN, NOW)).toBe("Asha Nair downloaded the list on 1 February.");
  });

  it("says what is left off it, and what the hotel has to be told", () => {
    expect(listNotes(listFixture())).toEqual([]);
    const one = listFixture({
      now: { rooms: 3, guests: 5, apart: 1 },
      leftOut: { unconfirmed: 1, kept: 1, leavers: 1 },
    });
    expect(listNotes(one)).toEqual([
      "1 room isn’t confirmed, so it isn’t on the list.",
      "1 room is kept for somebody, with no name for the hotel yet.",
      "1 person in a room isn’t coming and is left off.",
      "1 of the rooms was booked apart from those the hotel holds. Tell them.",
    ]);
    const more = listFixture({
      now: { rooms: 3, guests: 5, apart: 2 },
      leftOut: { unconfirmed: 3, kept: 2, leavers: 4 },
    });
    expect(listNotes(more)).toEqual([
      "3 rooms aren’t confirmed, so they aren’t on the list.",
      "2 rooms are kept for somebody, with no names for the hotel yet.",
      "4 people in rooms aren’t coming and are left off.",
      "2 of the rooms were booked apart from those the hotel holds. Tell them.",
    ]);
  });
});
