import {
  checkRoom,
  draftFromRoom,
  nightsHeld,
  numbersFrom,
  roomChanges,
  roomsBody,
  type RoomDraft,
} from "./room-form";
import { boardFixture, FULL, GARDEN, KEPT, SUITE_ID } from "./rooming.test-utils";

const DAYS = { dateFrom: "2027-02-12", dateTo: "2027-02-14" };
const NEW = { room: null, ...DAYS };
const draft = (overrides: Partial<RoomDraft> = {}): RoomDraft => ({
  ...draftFromRoom(NEW),
  categoryId: SUITE_ID,
  ...overrides,
});
const faults = (overrides: Partial<RoomDraft>, room: typeof FULL | null = null) =>
  Object.fromEntries(
    Object.entries(checkRoom(draft(overrides), room)).filter(([, fault]) => fault !== undefined),
  );

describe("the room numbers somebody types", () => {
  it("may be a run, a few, or both", () => {
    expect(numbersFrom("211-213, G4")).toEqual(["211", "212", "213", "G4"]);
    expect(numbersFrom("G1 – G3; Cottage 2\n7")).toEqual(["G1", "G2", "G3", "Cottage 2", "7"]);
    expect(numbersFrom("098-101")).toEqual(["098", "099", "100", "101"]);
    expect(numbersFrom(" , ")).toEqual([]);
  });

  it("are no run when it goes backwards, changes its letters or never ends", () => {
    for (const text of ["214-211", "G1-H4", "1-5000"]) expect(numbersFrom(text)).toBeNull();
  });
});

describe("new rooms", () => {
  it("begin with the wedding's own days, leaving the morning after", () => {
    expect(draftFromRoom(NEW)).toMatchObject({ checkIn: "2027-02-12", checkOut: "2027-02-15" });
  });

  it("need a kind, nights and, without numbers, how many there are", () => {
    expect(faults({})).toEqual({});
    expect(faults({ categoryId: "" })).toEqual({ categoryId: "Choose a kind of room" });
    expect(faults({ count: "0" })).toEqual({ count: "Enter how many, 100 at most" });
    expect(faults({ numbers: "211", count: "" })).toEqual({});
    expect(faults({ numbers: "211, 211" })).toEqual({
      numbers: "The same number is there twice",
    });
    expect(faults({ numbers: "9-1" })).toEqual({ numbers: "Write a run as 211-214" });
    expect(faults({ numbers: "1-60, 101-160" })).toEqual({ numbers: "100 rooms at a time" });
    expect(faults({ checkOut: "2027-02-12" })).toEqual({
      checkOut: "Choose a day after the first night",
    });
    expect(faults({ checkIn: "", checkOut: "" })).toEqual({
      checkIn: "Choose the first night",
      checkOut: "Choose the day they leave",
    });
    expect(faults({ extraBeds: "5" })).toEqual({ extraBeds: "0 to 4" });
  });

  it("send one for each number, or as many without one", () => {
    expect(roomsBody(draft({ numbers: "211-212", wing: " Lake wing ", extraBeds: "1" }))).toEqual({
      categoryId: SUITE_ID,
      checkIn: "2027-02-12",
      checkOut: "2027-02-15",
      wing: "Lake wing",
      floor: null,
      extraBeds: 1,
      isStepFree: false,
      isApart: false,
      keptFor: null,
      notes: null,
      numbers: ["211", "212"],
    });
    expect(roomsBody(draft({ count: "3" })).numbers).toEqual([null, null, null]);
  });

  it("take the nights the hotel holds most of that kind for", () => {
    const { held } = boardFixture();
    const [suite] = held;
    if (!suite) throw new Error("The board holds suites");
    const longer = { ...suite, checkIn: "2027-02-10", rooms: 2 };
    expect(nightsHeld([longer, ...held], SUITE_ID)).toEqual({
      checkIn: "2027-02-11",
      checkOut: "2027-02-15",
    });
    expect(nightsHeld([], SUITE_ID)).toBeNull();
  });
});

describe("a room that is changed", () => {
  it("sends only what changed", () => {
    const source = { room: FULL, ...DAYS };
    const opened = draftFromRoom(source);
    expect(roomChanges(opened, source)).toEqual({});
    expect(roomChanges({ ...opened, numbers: "213", isStepFree: true }, source)).toEqual({
      number: "213",
      isStepFree: true,
    });
    expect(roomChanges({ ...opened, numbers: "" }, source)).toEqual({ number: null });
  });

  it("has a number of its own, whatever it looks like, and is not counted", () => {
    expect(faults({ numbers: "9-1", count: "" }, GARDEN)).toEqual({});
  });

  it("is not kept for somebody while others are in it", () => {
    expect(faults({ keptFor: "the couple" }, FULL)).toEqual({
      keptFor: "Somebody is in it. Take them out first.",
    });
    expect(faults({ keptFor: "the couple" }, KEPT)).toEqual({});
  });
});
