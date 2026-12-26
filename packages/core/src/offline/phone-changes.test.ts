import { describe, expect, it } from "vitest";

import { weddingReadiness, type ReadinessCheck, type WeddingReadiness } from "../schemas/readiness";
import type { Shift } from "../schemas/roster";
import type { Cue, WeddingRunOfShow } from "../schemas/run-of-show";
import type { Journey } from "../schemas/travel";
import {
  isKind,
  withArrivalMarked,
  withCheckMarked,
  withCueMoved,
  withCuesShifted,
  withShiftMoved,
  withTaskMoved,
} from "./phone-changes";

const id = (n: number) => `0192f1a0-0000-7000-8000-00000000000${n}`;
const AT = "2027-02-13T14:05:00.000Z";
const made = { id: id(9), projectId: id(8), happenedAt: AT };

const check = (n: number, extra: Partial<ReadinessCheck> = {}): ReadinessCheck => ({
  ...{ id: id(n), title: `Check ${n}`, isRequired: true, owner: null, dueAt: null },
  ...{ status: "pending", blockedReason: null, doneBy: null, doneAt: null, doneWith: null },
  ...{ exception: null, version: 1 },
  ...extra,
});
const readiness = (...checks: ReadinessCheck[]): WeddingReadiness => ({
  people: [],
  functions: [
    {
      function: {
        ...{ id: id(7), name: "Sangeet", typeKey: "sangeet", functionDate: "2027-02-13" },
        ...{ startTime: "19:30", venue: null, wentLiveAt: null, endedAt: null },
      },
      readiness: "not_started",
      checks,
    },
  ],
});
const mark = (n: number, seen: ReadinessCheck["status"], status: ReadinessCheck["status"]) => ({
  ...{ ...made, kind: "check_mark" as const, recordId: id(n), seen },
  body: { status, blockedReason: status === "blocked" ? "No power" : null },
});

describe("a check marked without a signal", () => {
  it("is done by whoever marked it, when they did, and moves its function with it", () => {
    const now = withCheckMarked(readiness(check(1), check(2)), mark(1, "pending", "done"), "Asha");
    expect(now.functions[0]?.checks?.[0]).toMatchObject({
      ...{ status: "done", doneBy: "Asha", doneAt: AT },
    });
    expect(now.functions[0]?.readiness).toBe("in_progress");
    const all = withCheckMarked(now, mark(2, "pending", "done"), "Asha");
    expect(all.functions[0]?.readiness).toBe("ready");
    expect(weddingReadiness.parse(all)).toEqual(all);
    const back = withCheckMarked(all, mark(2, "done", "blocked"), "Asha");
    expect(back.functions[0]?.checks?.[1]).toMatchObject({
      blockedReason: "No power",
      doneBy: null,
    });
    expect(back.functions[0]?.readiness).toBe("blocked");
  });

  it("stays as AMPM has it where somebody else marked it first", () => {
    const theirs = readiness(check(1, { status: "blocked", blockedReason: "Rain" }));
    const now = withCheckMarked(theirs, mark(1, "pending", "done"), "Asha");
    expect(now.functions[0]?.checks).toEqual(theirs.functions[0]?.checks);
  });

  it("leaves a function that is live as it is", () => {
    const live = readiness(check(1));
    live.functions = live.functions.map((part) => ({ ...part, readiness: "live" }));
    const now = withCheckMarked(live, mark(1, "pending", "done"), "Asha");
    expect(now.functions[0]?.readiness).toBe("live");
  });
});

describe("a cue moved without a signal", () => {
  const cue: Cue = {
    ...{ id: id(1), title: "Doors open", startsAt: AT, endsAt: null, notes: null, caller: null },
    ...{ vendor: null, status: "pending", startedAt: null, endedAt: null, skipReason: null },
    version: 1,
  };
  const sheets = (cues: Cue[] | null): WeddingRunOfShow => ({
    ...{ people: [], vendors: [] },
    functions: [
      {
        function: readiness().functions[0]!.function,
        isLive: true,
        cues,
        sent: null,
        programmeLeft: 0,
      },
    ],
  });
  const move = (seen: Cue["status"], status: Cue["status"], skipReason: string | null = null) => ({
    ...{ ...made, kind: "cue_move" as const, recordId: id(1), seen },
    body: { status, skipReason },
  });

  it("has begun when it was pressed, and is over when that was", () => {
    const begun = withCueMoved(sheets([cue]), move("pending", "in_progress"));
    expect(begun.functions[0]?.cues?.[0]).toMatchObject({ startedAt: AT, endedAt: null });
    const later = { ...move("in_progress", "done"), happenedAt: "2027-02-13T14:20:00.000Z" };
    const over = withCueMoved(begun, later).functions[0]?.cues?.[0];
    expect(over).toMatchObject({ status: "done", startedAt: AT, endedAt: later.happenedAt });
  });

  it("is left alone on a sheet that has moved on, and on one the reader was only sent", () => {
    const moved = sheets([{ ...cue, status: "skipped", skipReason: "Late" }]);
    expect(withCueMoved(moved, move("pending", "done"))).toEqual(moved);
    expect(withCueMoved(sheets(null), move("pending", "done"))).toEqual(sheets(null));
  });
});

describe("the times moved without a signal (D-420)", () => {
  const at = (clock: string) => `2027-02-13T${clock}:00.000Z`;
  const cue = (n: number, startsAt: string, extra: Partial<Cue> = {}): Cue => ({
    ...{ id: id(n), title: `Moment ${n}`, startsAt, endsAt: null, notes: null, caller: null },
    ...{ vendor: null, status: "pending", startedAt: null, endedAt: null, skipReason: null },
    version: 1,
    ...extra,
  });
  const sheets = (...cues: Cue[]): WeddingRunOfShow => {
    const { function: fn } = readiness().functions[0]!;
    const sheet = { function: fn, isLive: true, cues, sent: null, programmeLeft: 0 };
    return { people: [], vendors: [], functions: [sheet] };
  };
  const shift = (seen: string, minutes = 5, functionId = id(7)) => ({
    ...{ ...made, kind: "cues_shift" as const, recordId: id(2), seen },
    body: { functionId, minutes },
  });
  const night = sheets(
    cue(1, at("14:00"), { status: "in_progress" }),
    cue(2, at("14:30"), { endsAt: at("15:00") }),
    cue(3, at("15:00")),
  );
  const times = (now: WeddingRunOfShow) =>
    now.functions[0]?.cues?.map(({ startsAt, endsAt }) => [startsAt, endsAt]);

  it("are those of what is to come from that moment on, and come back the same way", () => {
    const late = withCuesShifted(night, shift(at("14:30")));
    expect(times(late)).toEqual([
      [at("14:00"), null],
      [at("14:35"), at("15:05")],
      [at("15:05"), null],
    ]);
    expect(withCuesShifted(late, shift(at("14:35"), -5))).toEqual(night);
  });

  it("stay where somebody else moved them first, on another function and on a sheet only sent", () => {
    expect(withCuesShifted(night, shift(at("14:35")))).toEqual(night);
    expect(withCuesShifted(night, shift(at("14:30"), 5, id(6)))).toEqual(night);
    const [sheet] = night.functions;
    const sent = { ...night, functions: [{ ...sheet!, cues: null }] };
    expect(withCuesShifted(sent, shift(at("14:30")))).toEqual(sent);
  });
});

describe("a task and an arrival without a signal", () => {
  const task = { id: id(1), status: "in_progress" as const, blockedReason: null, closedAt: null };
  const move = { ...made, kind: "task_move" as const, recordId: id(1) };

  it("closes a task when it was done, and leaves any other", () => {
    const done = { ...move, seen: "in_progress" as const, body: { status: "completed" as const } };
    expect(withTaskMoved(task, done)).toMatchObject({ status: "completed", closedAt: AT });
    expect(withTaskMoved({ ...task, id: id(2) }, done).status).toBe("in_progress");
    expect(withTaskMoved(task, { ...done, seen: "blocked" }).status).toBe("in_progress");
  });

  it("marks an arrival once, and takes it back", () => {
    const journey = { id: id(1), arrivedAt: null } as unknown as Journey;
    const mark = { ...made, kind: "arrival_mark" as const, recordId: id(1) };
    const here = withArrivalMarked({ journeys: [journey] }, { ...mark, body: { isHere: true } });
    expect(here.journeys[0]?.arrivedAt).toBe(AT);
    const again = { ...mark, happenedAt: "2027-02-13T15:00:00.000Z", body: { isHere: true } };
    expect(withArrivalMarked(here, again).journeys[0]?.arrivedAt).toBe(AT);
    const back = withArrivalMarked(here, { ...again, body: { isHere: false } });
    expect(back.journeys[0]?.arrivedAt).toBeNull();
    expect([isKind(again, "arrival_mark"), isKind(again, "task_move", "cue_move")]).toEqual([
      ...[true, false],
    ]);
  });
});

describe("somebody on duty without a signal", () => {
  const theirs = (n: number, extra: Partial<Shift> = {}): Shift => ({
    ...{ id: id(n), person: { id: id(6), name: "Asha" }, functionId: null, role: "floater" },
    ...{ startsAt: "2027-02-13T14:00:00.000Z", endsAt: "2027-02-13T19:00:00.000Z", notes: null },
    ...{ status: "confirmed", isToTell: false, onDutyAt: null, offDutyAt: null, version: 1 },
    ...extra,
  });
  const move = (seen: Shift["status"], status: Shift["status"]) => ({
    ...{ ...made, kind: "shift_move" as const, recordId: id(1), seen },
    body: { status },
  });

  it("is there since they said so, and theirs is the only shift that moves", () => {
    const now = withShiftMoved({ shifts: [theirs(1), theirs(2)] }, move("confirmed", "on_duty"));
    expect(now.shifts).toEqual([theirs(1, { status: "on_duty", onDutyAt: AT }), theirs(2)]);
    const gone = withShiftMoved(now, move("on_duty", "off_duty"));
    expect(gone.shifts[0]).toMatchObject({ onDutyAt: AT, offDutyAt: AT });
    const back = withShiftMoved(now, move("on_duty", "confirmed"));
    expect(back.shifts[0]).toEqual(theirs(1));
  });

  it("stays as it is where it stands otherwise by now", () => {
    const shown = { shifts: [theirs(1, { status: "off_duty" })] };
    expect(withShiftMoved(shown, move("confirmed", "on_duty"))).toEqual(shown);
  });
});
