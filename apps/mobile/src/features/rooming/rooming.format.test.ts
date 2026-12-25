import {
  bedsWords,
  boardStanding,
  homeLine,
  homeWords,
  inWords,
  roomFault,
  roomLine,
  roomName,
  roomStatus,
  roomSummary,
  standingWords,
  whoWords,
} from "./rooming.format";
import {
  boardFixture,
  EMPTY,
  FULL,
  GARDEN,
  KEPT,
  LATA,
  LEFT,
  MEERA,
  personFixture,
  RAO,
  ROHAN,
  roomFixture,
  STEP_FREE,
  VED,
} from "./rooming.test-utils";

const GONE = personFixture("0301", "Uma Joshi", { standing: "gone" });

describe("a room", () => {
  it("is named by its number, or by its kind while it has none", () => {
    expect(roomName(FULL)).toBe("Room 211");
    expect(roomName(GARDEN)).toBe("Heritage room, no number yet");
    expect(inWords(FULL)).toBe("room 211");
    expect(inWords(GARDEN)).toBe("a Heritage room without a number");
  });

  it("counts its beds without the babies, and says only how many there are while nobody knows how many it sleeps", () => {
    expect(bedsWords(FULL)).toBe("2 of 3");
    expect(bedsWords(EMPTY)).toBe("0 of 3");
    expect(bedsWords(KEPT)).toBeNull();
    const unknown = { ...FULL, category: { ...FULL.category, sleeps: null } };
    expect(bedsWords(unknown)).toBe("2");
    expect(bedsWords({ ...unknown, people: [] })).toBeNull();
    expect(bedsWords({ ...EMPTY, extraBeds: 1 })).toBe("0 of 4");
  });

  it("says who has it, whom it is kept for or that it is empty", () => {
    expect(roomLine(FULL)).toBe("Rohan, Meera and Ved");
    expect(roomLine(KEPT)).toBe("Kept for the couple");
    expect(roomLine(EMPTY)).toBe("Empty");
    expect(roomLine(STEP_FREE)).toBe("Empty, step-free");
  });

  it("names a home when more are in it than fit on a card", () => {
    const fourth = personFixture("0302", "Savitri Kapoor");
    const friend = personFixture("0303", "Lata Iyer", {
      household: { id: LATA.household.id, name: "Iyer" },
    });
    expect(whoWords([])).toBe("");
    expect(whoWords([ROHAN])).toBe("Rohan Kapoor");
    expect(whoWords([ROHAN, MEERA])).toBe("Rohan and Meera");
    expect(whoWords([ROHAN, MEERA, VED, fourth])).toBe("Kapoor family");
    expect(whoWords([ROHAN, MEERA, VED, friend])).toBe("Rohan and 3 more");
  });

  it("needs a look when somebody in it no longer comes, or it has too few beds", () => {
    expect(roomFault(FULL)).toBeNull();
    expect(roomFault(EMPTY)).toBeNull();
    expect(roomFault(LEFT)).toBe("Nikhil Joshi is not coming and still has room 111.");
    expect(roomFault({ ...LEFT, people: [GONE] })).toBe(
      "Uma Joshi is off the guest list and still has room 111.",
    );
    expect(roomFault({ ...LEFT, people: [...LEFT.people, GONE] })).toBe(
      "2 people in room 111 are not coming.",
    );
    const crowded = roomFixture({
      category: { ...EMPTY.category, sleeps: 1 },
      people: [ROHAN, MEERA],
    });
    expect(roomFault(crowded)).toBe("Room 212 has 2 guests and 1 bed.");
    expect(roomFault({ ...crowded, extraBeds: 1 })).toBeNull();
  });

  it("is read out whole", () => {
    expect(roomSummary(FULL)).toBe("Room 211. 2 of 3 beds taken. Rohan, Meera and Ved. Confirmed");
    expect(roomSummary(EMPTY)).toBe("Room 212. 0 of 3 beds taken. Empty");
    expect(roomSummary(KEPT)).toBe("Room 15. Kept for the couple. To confirm");
    expect(roomSummary(LEFT)).toContain("Nikhil Joshi is not coming and still has room 111.");
  });

  it("says how far it has come", () => {
    expect(
      (["proposed", "confirmed", "checked_in", "checked_out"] as const).map(
        (status) => roomStatus({ status }).label,
      ),
    ).toEqual(["To confirm", "Confirmed", "They are here", "They have left"]);
  });
});

describe("a person in a room", () => {
  it("has a word of their own only when they may not come", () => {
    expect(standingWords({ standing: "coming" })).toBeNull();
    expect(standingWords({ standing: null })).toBeNull();
    expect(standingWords({ standing: "maybe" })).toBe("Has not said yes yet");
    expect(standingWords({ standing: "not_coming" })).toBe("Not coming");
    expect(standingWords({ standing: "gone" })).toBe("Off the guest list");
  });
});

describe("where the board stands", () => {
  const counts = { guests: 38, notNeeded: 0 };

  it("counts what is given out of all the hotel holds, and who waits", () => {
    expect(boardStanding(boardFixture(), counts)).toBe(
      "3 of 47 rooms given out. 38 guests have no room yet.",
    );
    expect(boardStanding(boardFixture(), { guests: 1, notNeeded: 0 })).toContain(
      "1 guest has no room yet.",
    );
    expect(boardStanding(boardFixture(), { guests: 0, notNeeded: 0 })).toContain(
      "Nobody is waiting for one.",
    );
  });

  it("leaves the guests out for whoever may not read them", () => {
    expect(boardStanding(boardFixture(), undefined)).toBe("3 of 47 rooms given out.");
  });

  it("adds the rooms that were booked apart, and counts the board where the hotel holds fewer", () => {
    const apart = roomFixture({ id: "apart", isApart: true, people: [ROHAN] });
    const board = boardFixture({ rooms: [apart] });
    expect(boardStanding(board, undefined)).toBe("1 of 48 rooms given out.");
    expect(boardStanding({ ...board, held: [] }, undefined)).toBe("1 of 1 room given out.");
    expect(boardStanding({ ...board, held: [], rooms: [] }, undefined)).toBe("No rooms held yet.");
  });
});

describe("a home without a room", () => {
  it("is named with how many it is, or by its one person", () => {
    expect([homeWords(RAO), homeLine(RAO)]).toEqual(["Rao family, 4", "The ground floor, please"]);
    expect([homeWords(LATA), homeLine(LATA)]).toEqual(["Lata Iyer", "Iyer"]);
  });
});
