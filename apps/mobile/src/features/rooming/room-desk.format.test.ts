import { deskDone, deskWords, GIVES_KEY, nextAtDesk, TAKES_KEY, wayBack } from "./room-desk.format";
import { EMPTY, FULL, roomFixture, ROHAN } from "./rooming.test-utils";

const IN = { ...FULL, status: "checked_in", checkedInAt: "2027-02-11T08:35:00.000Z" } as const;
const OUT = { ...IN, status: "checked_out", checkedOutAt: "2027-02-15T05:00:00.000Z" } as const;

describe("what the hotel's desk does next with a room (D-423)", () => {
  it("gives out a confirmed one from its first night to its last morning", () => {
    // It opens on 11 February, and they leave on the 15th.
    for (const day of ["2027-02-11", "2027-02-13", "2027-02-15"]) {
      expect(nextAtDesk(FULL, day)).toBe("check-in");
    }
    expect(nextAtDesk(FULL, "2027-02-10")).toBeNull();
    expect(nextAtDesk(FULL, "2027-02-16")).toBeNull();
  });

  it("gives out none that nobody is in, or that waits to be confirmed", () => {
    expect(nextAtDesk({ ...EMPTY, status: "confirmed" }, "2027-02-11")).toBeNull();
    expect(nextAtDesk(roomFixture({ people: [ROHAN] }), "2027-02-11")).toBeNull();
  });

  it("takes the key back on any day after, and then nothing", () => {
    expect(nextAtDesk(IN, "2027-02-20")).toBe("check-out");
    expect(nextAtDesk(OUT, "2027-02-15")).toBeNull();
  });

  it("puts either back one step", () => {
    expect(wayBack(FULL)).toBeNull();
    expect(wayBack(IN)?.move).toEqual({ seen: "checked_in", status: "confirmed" });
    expect(wayBack(OUT)?.move).toEqual({ seen: "checked_out", status: "checked_in" });
  });
});

describe("what is said of it", () => {
  it("has the time, and the day once that is another one", () => {
    const sameDay = new Date("2027-02-11T12:00:00.000Z");
    expect(deskWords(FULL, sameDay)).toBeNull();
    expect(deskWords(IN, sameDay)).toBe("Here since 14:05");
    expect(deskWords(IN, new Date("2027-02-12T12:00:00.000Z"))).toBe(
      "Here since 14:05 on 11 February 2027",
    );
    expect(deskWords(OUT, new Date("2027-02-15T12:00:00.000Z"))).toBe("Left at 10:30");
  });

  it("names the room in each of the four things that may be pressed", () => {
    expect(deskDone(IN, GIVES_KEY)).toBe("Room 211: checked in");
    expect(deskDone(OUT, TAKES_KEY)).toBe("Room 211: checked out");
    expect(deskDone(FULL, { seen: "checked_in", status: "confirmed" })).toBe(
      "Room 211: not checked in yet",
    );
    expect(deskDone(IN, { seen: "checked_out", status: "checked_in" })).toBe(
      "Room 211: not checked out yet",
    );
  });
});
