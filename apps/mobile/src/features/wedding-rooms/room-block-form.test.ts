import {
  checkRooms,
  draftFromBlock,
  givenBackAfter,
  kindChoices,
  rateFault,
  roomsBody,
  roomsChanges,
  type RoomBlockDraft,
} from "./room-block-form";
import { FORT, inr, LAKE, roomsFixture } from "./wedding-rooms.test-utils";

const DAYS = { dateFrom: "2027-02-12", dateTo: "2027-02-14" };
const source = { block: roomsFixture(), ...DAYS };
const draft = (overrides: Partial<RoomBlockDraft> = {}): RoomBlockDraft => ({
  ...draftFromBlock(source),
  ...overrides,
});
const wrongIn = (typed: RoomBlockDraft): Record<string, string> =>
  Object.fromEntries(
    Object.entries(checkRooms(typed)).flatMap(([field, said]) =>
      said === undefined ? [] : [[field, said]],
    ),
  );
const faults = (overrides: Partial<RoomBlockDraft>) => wrongIn(draft(overrides));

describe("the form for rooms held at a hotel (D-382)", () => {
  it("begins new ones on the wedding's own days, leaving the morning after", () => {
    const fresh = draftFromBlock({ block: null, ...DAYS });
    expect(fresh).toMatchObject({ checkIn: "2027-02-12", checkOut: "2027-02-15" });
    expect(Object.keys(wrongIn(fresh))).toEqual(["categoryId", "rooms"]);
  });

  it("says what is wrong on the field that is", () => {
    expect(faults({})).toEqual({});
    expect(faults({ rooms: "forty" })).toEqual({ rooms: "Enter how many, such as 40" });
    expect(faults({ rooms: "3" })).toEqual({ givenBack: "More than are held" });
    expect(faults({ checkOut: "2027-02-11" })).toEqual({
      checkOut: "Choose a day after the first night",
    });
    expect(faults({ releaseBy: "2027-02-12" })).toEqual({
      releaseBy: "Choose a day before the first night",
    });
    expect(faults({ releaseBy: "" })).toEqual({});
    expect(rateFault("20000000")).toBe("That is more than a room costs");
    expect(rateFault("11,000")).toBeUndefined();
  });

  it("sends all of new ones, and only what changed of others", () => {
    expect(roomsBody(draft({ notes: "  " }))).toEqual({
      categoryId: roomsFixture().category.id,
      checkIn: "2027-02-11",
      checkOut: "2027-02-15",
      rooms: 40,
      status: "contracted",
      releaseBy: "2027-01-12",
      familyRate: inr(11_000),
      notes: null,
    });
    expect(roomsChanges(draft(), source)).toEqual({});
    expect(roomsChanges(draft({ rooms: "42", givenBack: "4", familyRate: "" }), source)).toEqual({
      rooms: 42,
      roomsGivenBack: 4,
      familyRate: null,
    });
  });

  it("names the hotel of a kind only when there are two, and keeps one its hotel lost", () => {
    const labels = (hotels: Parameters<typeof kindChoices>[0]["hotels"], own = null) =>
      kindChoices({ hotels }, own).map(({ label }) => label);
    expect(labels([LAKE])).toEqual(["Lake-view suite", "Heritage room"]);
    expect(labels([LAKE, FORT])).toContain("Royal room, Rose Fort");
    const gone = { id: "018f0000-0000-7000-8000-000000009999", name: "Tent", sleeps: 2 };
    expect(kindChoices({ hotels: [LAKE] }, gone)[0]?.label).toBe("Tent");
  });

  it("adds what goes back now to what went back before", () => {
    expect(givenBackAfter(roomsFixture(), "10")).toBe(15);
    for (const text of ["", "0", "36", "some"]) {
      expect(givenBackAfter(roomsFixture(), text)).toBeNull();
    }
  });
});
