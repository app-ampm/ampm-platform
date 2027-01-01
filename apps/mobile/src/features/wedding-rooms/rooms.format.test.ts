import {
  heldStanding,
  keptLine,
  kindHint,
  releaseFact,
  sleepsLine,
  statusLook,
  stayLine,
} from "./rooms.format";
import { ASKED, FORT, LAKE, roomsFixture } from "./wedding-rooms.test-utils";

const NOW = new Date(2026, 10, 6, 12);

describe("the words for rooms held at a hotel (D-382)", () => {
  it("say how many are left, for which nights and for whom", () => {
    expect(keptLine({ rooms: 40, roomsGivenBack: 0 })).toBe("40 rooms");
    expect(keptLine({ rooms: 40, roomsGivenBack: 5 })).toBe("35 rooms, 5 given back");
    expect(keptLine({ rooms: 40, roomsGivenBack: 40 })).toBe("All 40 given back");
    expect(stayLine(roomsFixture())).toBe("11 to 15 February 2027, 4 nights");
    expect(sleepsLine(roomsFixture())).toBe("Sleeps 2 each, 70 people");
    const unknown = { id: "x", name: "Royal room", sleeps: null };
    expect(sleepsLine(roomsFixture({ category: unknown }))).toBeNull();
  });

  it("say how far the hotel has gone, until all of them are back", () => {
    expect(statusLook(ASKED)).toEqual({ label: "Asked for", tone: "warning" });
    expect(statusLook(roomsFixture())).toEqual({ label: "Contract signed", tone: "success" });
    const back = roomsFixture({ roomsGivenBack: 40 });
    expect(statusLook(back)).toEqual({ label: "Given back", tone: "neutral" });
  });

  it("say when the rest go back, louder as the day nears", () => {
    const by = "2027-01-12";
    expect(releaseFact({ by, standing: "later" }, NOW)).toEqual({ day: "12 January", look: null });
    expect(releaseFact({ by, standing: "soon" }, NOW).look?.tone).toBe("warning");
    expect(releaseFact({ by, standing: "past" }, NOW).look).toEqual({
      label: "That day has passed",
      tone: "danger",
    });
  });

  it("count the fullest night, and those only asked for apart from it", () => {
    const heritage = roomsFixture();
    const nextNights = roomsFixture({ checkIn: "2027-02-15", checkOut: "2027-02-17" });
    expect(heldStanding([heritage, nextNights])).toBe(
      "35 rooms on the fullest night, for 70 people",
    );
    expect(heldStanding([heritage, ASKED])).toBe(
      "35 rooms on the fullest night, for 70 people. 12 more asked for.",
    );
    expect(heldStanding([ASKED])).toBe("12 rooms asked for, none held yet");
    expect(heldStanding([roomsFixture({ roomsGivenBack: 40 })])).toBeUndefined();
  });

  it("say what is known of a kind of room", () => {
    const [suite] = LAKE.kinds;
    const [royal] = FORT.kinds;
    expect(suite && kindHint(suite)).toBe("24 at the hotel, sleeps 3 each");
    expect(suite && kindHint({ ...suite, rooms: null })).toBe("Sleeps 3 each");
    expect(royal && kindHint(royal)).toBeUndefined();
  });
});
