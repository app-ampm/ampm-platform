import {
  floorsOf,
  fullWords,
  kindsOf,
  kindWords,
  roomOption,
  roomsFor,
  wingsOf,
} from "./room-groups";
import {
  boardFixture,
  EMPTY,
  FULL,
  GARDEN,
  KEPT,
  LEFT,
  MEERA,
  RAO,
  ROHAN,
  roomFixture,
  STEP_FREE,
  TWO_HOTELS,
  VED,
} from "./rooming.test-utils";

describe("the rooms by wing and floor", () => {
  it("have a tab for each wing, with the hotel only where there are two", () => {
    expect(wingsOf(boardFixture()).map(({ label }) => label)).toEqual(["Lake wing", "Garden wing"]);
    expect(wingsOf(TWO_HOTELS).map(({ label }) => label)).toEqual([
      "Lake wing, The Lake Pavilion",
      "Rose Fort",
    ]);
    const plain = boardFixture({ rooms: [roomFixture({ wing: null })] });
    expect(wingsOf(plain).map(({ label }) => label)).toEqual(["Other rooms"]);
  });

  it("stand by their kind in a wing, with how many sleep in one where that is known", () => {
    const kinds = kindsOf([FULL, STEP_FREE, EMPTY]);
    expect(kinds.map(({ label }) => label)).toEqual(["Lake-view suite", "Heritage room"]);
    expect(kinds.map(kindWords)).toEqual(["2 rooms, sleeps 3", "1 room, sleeps 2"]);
    const category = { ...FULL.category, sleeps: null };
    expect(kindsOf([{ ...FULL, category }]).map(kindWords)).toEqual(["1 room"]);
  });

  it("go from the ground up, whatever the floors are called", () => {
    const at = (floor: string | null) => roomFixture({ id: `${floor}`, floor });
    const labels = (...floors: (string | null)[]) =>
      floorsOf(floors.map(at)).map(({ label }) => label);
    expect(labels("Second floor", "First floor", "Ground floor")).toEqual([
      "Ground floor",
      "First floor",
      "Second floor",
    ]);
    expect(labels("Floor 10", "Floor 2", "Basement", "Terrace", null)).toEqual([
      "Basement",
      "Floor 2",
      "Floor 10",
      "Terrace",
      "Floor not written down",
    ]);
    expect(labels(null)).toEqual([null]);
  });

  it("say how many are given out", () => {
    expect(fullWords([FULL, KEPT, EMPTY])).toBe("2 of 3 given out");
  });
});

describe("the rooms somebody fits in", () => {
  const numbers = (...given: Parameters<typeof roomsFor>) =>
    roomsFor(...given).map(({ number }) => number);
  const all = [FULL, EMPTY, STEP_FREE, KEPT, LEFT, GARDEN];

  it("are the ones with a bed for each, the empty and closest first", () => {
    expect(numbers([ROHAN, MEERA], all)).toEqual(["14", null, "212"]);
    expect(numbers([ROHAN], all)).toEqual(["14", null, "212", "211", "111"]);
    expect(numbers(RAO.people, all)).toEqual([]);
  });

  it("take a baby into a full room, for it needs no bed", () => {
    expect(numbers([VED], [{ ...FULL, category: { ...FULL.category, sleeps: 2 } }])).toEqual([
      "211",
    ]);
  });

  it("are never one that is kept, or whose guests have come", () => {
    expect(numbers([ROHAN], [KEPT, { ...EMPTY, status: "checked_in" }])).toEqual([]);
  });

  it("count one whose beds nobody knows, for the team knows the hotel", () => {
    const unknown = { ...EMPTY, category: { ...EMPTY.category, sleeps: null } };
    expect(numbers(RAO.people, [unknown])).toEqual(["212"]);
    expect(roomOption(unknown).description).toBe("Lake-view suite, Lake wing, Second floor");
  });

  it("say where they are, how many beds are free and whether they are step-free", () => {
    expect(roomOption(STEP_FREE)).toEqual({
      value: STEP_FREE.id,
      label: "Room 14",
      description: "Heritage room, Lake wing, Ground floor, 2 beds free, step-free",
    });
    expect(roomOption(FULL).description).toContain("1 bed free");
  });
});
