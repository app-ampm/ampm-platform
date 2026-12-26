import { describe, expect, it } from "vitest";

import { cuesToShift, liveSheet } from "./live-sheet";
import type { Cue, CueStatus } from "./schemas/run-of-show";

const at = (clock: string): string => `2027-02-13T${clock}:00.000Z`;
const moment = (id: string, status: CueStatus, starts: string, ends?: string): Cue => ({
  ...{ id, status, title: id, startsAt: at(starts), endsAt: ends ? at(ends) : null },
  ...{ notes: null, caller: null, vendor: null, version: 1 },
  ...{ startedAt: null, endedAt: null, skipReason: null },
});
const ids = (cues: readonly Cue[]) => cues.map(({ id }) => id);

const DOORS = moment("doors", "done", "13:00");
const DINNER = moment("dinner", "pending", "15:30", "16:15");
const PHOTOS = moment("photos", "pending", "16:00");
const CARS = moment("cars", "pending", "18:45");

describe("what is now on a run of show (D-420)", () => {
  const look = (cues: readonly Cue[], clock: string) => liveSheet(cues, new Date(at(clock)));

  it("is the next to come while nothing is on", () => {
    const { current, isNow, minutesLate, coming, doneCount } = look(
      [DOORS, DINNER, PHOTOS, CARS],
      "15:00",
    );
    expect([current?.id, isNow, minutesLate, doneCount]).toEqual(["dinner", false, 0, 1]);
    expect(ids(coming)).toEqual(["photos", "cars"]);
  });

  it("is what is due, late once five minutes have gone by", () => {
    const sheet = [DOORS, DINNER, PHOTOS, CARS];
    const seen = ["15:30", "15:34", "15:35", "16:40"].map((clock) => look(sheet, clock));
    expect(seen.map(({ current, isNow }) => [current?.id, isNow])).toEqual(
      Array(4).fill(["dinner", true]),
    );
    expect(seen.map(({ minutesLate }) => minutesLate)).toEqual([0, 0, 5, 70]);
  });

  it("is what goes on until something else is due, and stays beside it then", () => {
    const sheet = [DOORS, { ...DINNER, status: "in_progress" } as const, PHOTOS, CARS];
    expect(look(sheet, "15:45")).toMatchObject({ current: { id: "dinner" }, alsoOn: [] });
    const due = look(sheet, "16:00");
    expect([due.current?.id, ids(due.alsoOn), ids(due.coming)]).toEqual([
      "photos",
      ["dinner"],
      ["cars"],
    ]);
  });

  it("is late once what goes on should have been over; one with no end never is", () => {
    const on = { ...DINNER, status: "in_progress" } as const;
    expect(look([on, CARS], "16:14").minutesLate).toBe(0);
    expect(look([on, CARS], "16:25").minutesLate).toBe(10);
    expect(look([{ ...on, endsAt: null }, CARS], "18:00").minutesLate).toBe(0);
  });

  it("is nothing once all of it is over or skipped, or nothing is written", () => {
    for (const sheet of [[], [DOORS, { ...DINNER, status: "skipped" } as const]]) {
      expect(look(sheet, "17:00")).toMatchObject({ current: null, isNow: false, minutesLate: 0 });
    }
  });
});

describe("the times that move", () => {
  it("are those still to come, from one moment on or all of them", () => {
    const sheet = [DOORS, DINNER, PHOTOS, CARS];
    const from = (fromCueId: string | null) => ids(cuesToShift(sheet, { fromCueId }));
    expect(from(null)).toEqual(["dinner", "photos", "cars"]);
    expect(from("photos")).toEqual(["photos", "cars"]);
    expect(from("doors")).toEqual(["dinner", "photos", "cars"]);
    expect(from("gone")).toEqual([]);
  });
});
