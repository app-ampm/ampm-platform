import {
  badWords,
  fixedWords,
  incidentFacts,
  lineFacts,
  openLine,
  openCount,
  openForWords,
  shortName,
  stepsOf,
  tookWords,
} from "./incidents.format";
import { FAINT, HOTEL, incidentFixture, NOW, SANGEET, VAN, WATER } from "./incidents.test-utils";

const now = new Date(NOW);

describe("the words of an incident (D-411)", () => {
  it("says for how long one is open, and how bad it is", () => {
    const open = (reportedAt: string) => openForWords({ reportedAt }, now);
    expect(open("2027-02-13T12:11:30.000Z")).toBe("Just now");
    expect(open("2027-02-13T12:11:00.000Z")).toBe("1 minute");
    expect(open("2027-02-13T09:00:00.000Z")).toBe("3 hours");
    expect(open("2027-02-11T06:00:00.000Z")).toBe("2 days");
    // A phone's clock may run a little ahead of the server's.
    expect(open("2027-02-13T12:13:00.000Z")).toBe("Just now");
    expect(badWords({ severity: "medium" })).toBe("Medium, fix it soon");
  });

  it("says how long it took to put right", () => {
    const took = (until: string) => tookWords("2027-02-12T06:00:00.000Z", until);
    expect(took("2027-02-12T06:00:20.000Z")).toBe("1 min");
    expect(took("2027-02-12T06:22:00.000Z")).toBe("22 min");
    expect(took("2027-02-12T09:10:00.000Z")).toBe("3 h 10 min");
    expect(took("2027-02-15T06:00:00.000Z")).toBe("3 days");
    expect(fixedWords(FAINT)).toEqual({ who: "Priya Manager", how: "Fixed in 9 min" });
  });

  it("heads the page with how many are open, and whether somebody has each", () => {
    expect([0, 1, 3].map(openCount)).toEqual([
      "nothing is open",
      "one open incident",
      "three open incidents",
    ]);
    expect(openLine([])).toBeUndefined();
    expect(openLine([VAN])).toBe("Nobody has it yet");
    expect(openLine([WATER])).toBe("Somebody sees to it");
    expect(openLine([WATER, WATER])).toBe("Somebody sees to each of them");
    expect(shortName(HOTEL.name)).toBe("Mr Solanki");
  });

  it("says when one nobody has goes up, and that it went up", () => {
    const facts = (extra: Parameters<typeof incidentFixture>[0]) =>
      incidentFacts(incidentFixture(extra), [SANGEET], now).find(({ key }) => key === "with");
    const nobodys = { status: "open", holder: null } as const;
    expect(facts({ ...nobodys, goesUpAt: "2027-02-13T12:15:00.000Z" })).toMatchObject({
      title: "Nobody yet",
      detail: "Goes up to the Super Admins at 17:45",
    });
    expect(facts({ ...nobodys, goesUpAt: "2027-02-13T12:11:00.000Z" })?.detail).toBe(
      "Goes up to the Super Admins now",
    );
    expect(facts({ status: "escalated" })?.detail).toBe("Went up to the Super Admins");
  });

  it("tells what was done, by whom, line by line", () => {
    const at = "2027-02-13T12:00:00.000Z";
    const line = { id: "1", at, by: "Zoya", to: null, text: null };
    const told = (kind: "went_up" | "started" | "closed" | "reopened", extra = {}) =>
      lineFacts({ lines: [{ ...line, kind, ...extra }] }, now)[0];
    expect(told("went_up", { by: null })).toMatchObject({
      title: "Went up to the Super Admins",
      detail: "Nobody had it in time",
    });
    expect(told("went_up", { text: "No reply" })?.detail).toBe("Zoya: No reply");
    expect(told("started")).toMatchObject({ label: "17:30", title: "Being seen to" });
    expect(told("closed")?.detail).toBe("Zoya");
    expect(told("reopened")?.title).toBe("It is back");
    const note = { ...line, kind: "note", text: "Dried, and changed the cable" } as const;
    const wentUp = { ...line, id: "2", kind: "went_up", by: null } as const;
    expect(stepsOf({ lines: [note, wentUp] }, now)).toEqual([
      { key: "1", title: "17:30", detail: "Zoya: Dried, and changed the cable" },
      { key: "2", title: "17:30", detail: "Went up to the Super Admins. Nobody had it in time" },
    ]);
  });
});
