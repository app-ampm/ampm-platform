import { isStillThere, wayBack } from "./last-press";
import { countLine, isGoingOn, lateWords, whenWords } from "./live.format";
import { DINNER, DOORS, sheetOf } from "./run-of-show.test-utils";

const FN = sheetOf().function;
const BEGAN = "2027-02-13T14:00:00.000Z";

describe("the words of an evening (D-420)", () => {
  it("say how it keeps to its plan", () => {
    expect([0, 7, 60, 70, 125].map(lateWords)).toEqual([
      "On time",
      "7 min late",
      "1 h late",
      "1 h 10 min late",
      "2 h 5 min late",
    ]);
  });

  it("say when a moment is, by its plan and once it is on", () => {
    expect(whenWords(DOORS)).toBe("Planned 18:30");
    expect(whenWords(DINNER)).toBe("Planned 21:00, until 21:45");
    const on = { ...DINNER, status: "in_progress", startedAt: "2027-02-13T15:32:00.000Z" } as const;
    expect(whenWords(on)).toBe("Since 21:02, until 21:45");
    const late = { ...on, startedAt: "2027-02-13T16:20:00.000Z" };
    expect(whenWords(late)).toBe("Since 21:50, planned until 21:45");
  });

  it("count what is done and what is to come, and leave out what is none", () => {
    const at = (...all: ("done" | "pending" | "skipped" | "in_progress")[]) =>
      countLine(all.map((status) => ({ status })));
    expect(at("done", "done", "pending")).toBe("2 done, 1 to come");
    expect(at("done", "in_progress", "skipped", "pending")).toBe(
      "1 done, 1 on now, 1 skipped, 1 to come",
    );
    expect(at("done")).toBe("1 done");
  });

  it("know a function that goes on from one that is to come or over", () => {
    expect(isGoingOn(FN)).toBe(false);
    expect(isGoingOn({ ...FN, wentLiveAt: BEGAN })).toBe(true);
    expect(isGoingOn({ ...FN, wentLiveAt: BEGAN, endedAt: BEGAN })).toBe(false);
  });
});

describe("the last press (D-420)", () => {
  const done = { ...DOORS, status: "done", version: 2 } as const;
  const later = { ...DOORS, startsAt: "2027-02-13T13:05:00.000Z", version: 2 };

  it("stands for as long as the moment is as it left it", () => {
    const moved = { kind: "moved", cue: DOORS, to: "done" } as const;
    expect(isStillThere(moved, done)).toBe(true);
    expect(isStillThere(moved, DOORS)).toBe(false);
    expect(isStillThere(moved, undefined)).toBe(false);
    const shifted = { kind: "shifted", cue: DOORS, minutes: 5 } as const;
    expect(isStillThere(shifted, later)).toBe(true);
    expect(isStillThere(shifted, { ...later, status: "done" })).toBe(false);
    expect(isStillThere(shifted, DOORS)).toBe(false);
  });

  it("is taken back to where the moment stood, with the reason it had", () => {
    const skipped = { ...DOORS, status: "skipped", skipReason: "Rain" } as const;
    const press = { kind: "moved", cue: skipped, to: "done" } as const;
    expect(wayBack(press, done, FN.id)).toEqual({
      cueId: DOORS.id,
      move: { version: 2, status: "skipped", skipReason: "Rain" },
    });
    expect(wayBack({ kind: "shifted", cue: DOORS, minutes: 5 }, later, FN.id)).toEqual({
      functionId: FN.id,
      shift: { minutes: -5, fromCueId: DOORS.id, seen: later.startsAt },
    });
  });
});
