import { describe, expect, it } from "vitest";

import { cueChanges, cueOverlaps, cueTimesAfter } from "./run-of-show";
import {
  cueMoveRequest,
  cueShiftRequest,
  cueTimesFault,
  cueUpdateRequest,
  type CueStatus,
  type SentCue,
} from "./schemas/run-of-show";

const cue = (n: number, overrides: Partial<SentCue> = {}): SentCue => ({
  id: `0192f1a0-0000-7000-8000-00000000000${n}`,
  title: `Cue ${n}`,
  startsAt: `2027-02-13T1${n}:00:00.000Z`,
  endsAt: null,
  notes: null,
  caller: null,
  vendor: null,
  ...overrides,
});
const DOORS = cue(1, { title: "Doors open" });
const DINNER = cue(2, { title: "Dinner", endsAt: "2027-02-13T13:15:00.000Z" });
const SONG = cue(4, { title: "Last song" });

describe("what is new since the crew's version (D-407)", () => {
  it("is nothing while the sheet says the same, whoever wrote the moment down", () => {
    const again = { ...DOORS, startsAt: "2027-02-13T16:30:00.000+05:30" };
    expect(cueChanges([DOORS, DINNER], [again, DINNER])).toEqual([]);
  });

  it("names what came, moved, changed and went", () => {
    const earlier = { ...DOORS, startsAt: "2027-02-13T10:45:00.000Z" };
    const called = { ...DINNER, caller: { userId: null, name: "Hotel kitchen" } };
    const boat = cue(3, { title: "The couple arrive by boat" });
    expect(cueChanges([DOORS, DINNER, SONG], [earlier, called, boat])).toEqual([
      {
        kind: "moved",
        id: DOORS.id,
        title: "Doors open",
        was: DOORS.startsAt,
        now: earlier.startsAt,
      },
      { kind: "changed", id: DINNER.id, title: "Dinner" },
      { kind: "added", id: boat.id, title: "The couple arrive by boat" },
      { kind: "gone", id: SONG.id, title: "Last song" },
    ]);
  });
});

describe("the cues that run into one another", () => {
  it("are those that start while one that says its end is still on", () => {
    const photos = cue(3, { title: "Photos", startsAt: "2027-02-13T13:00:00.000Z" });
    expect(cueOverlaps([DOORS, DINNER, photos, SONG])).toEqual([
      { first: DINNER, second: photos, from: photos.startsAt, until: DINNER.endsAt },
    ]);
    const short = { ...photos, endsAt: "2027-02-13T13:05:00.000Z" };
    expect(cueOverlaps([DINNER, short])[0]?.until).toBe(short.endsAt);
  });

  it("are none where one ends as the next begins, or nothing says its end", () => {
    const next = cue(3, { startsAt: "2027-02-13T13:15:00.000Z" });
    expect(cueOverlaps([DINNER, next])).toEqual([]);
    expect(cueOverlaps([DOORS, { ...SONG, startsAt: DOORS.startsAt }])).toEqual([]);
  });
});

describe("what is sent about a cue", () => {
  it("says why one is skipped, and by how much the sheet moves", () => {
    expect(cueMoveRequest.safeParse({ status: "done", version: 1 }).success).toBe(true);
    const skipped = cueMoveRequest.safeParse({ status: "skipped", version: 1, skipReason: " " });
    expect(skipped.error?.issues[0]).toMatchObject({ path: ["skipReason"] });
    expect(cueShiftRequest.safeParse({ minutes: 0 }).success).toBe(false);
    expect(cueShiftRequest.parse({ minutes: -15 })).toMatchObject({
      minutes: -15,
      fromCueId: null,
    });
  });

  it("changes something, and never ends before it starts", () => {
    expect(cueUpdateRequest.safeParse({}).success).toBe(false);
    expect(cueTimesFault(DOORS.startsAt, null)).toBeUndefined();
    expect(cueTimesFault(DOORS.startsAt, DOORS.startsAt)).toBeUndefined();
    expect(cueTimesFault(DINNER.startsAt, DOORS.startsAt)).toBe("It ends before it starts");
  });
});

describe("when a cue began and was over (D-407)", () => {
  it("follows where it goes", () => {
    const [at, before] = ["2027-02-13T14:05:00.000Z", "2027-02-13T13:45:00.000Z"];
    const from = (startedAt: string | null, to: CueStatus) => {
      const times = cueTimesAfter({ startedAt }, to, at);
      return [times.startedAt, times.endedAt];
    };
    expect(from(null, "in_progress")).toEqual([at, null]);
    expect(from(before, "done")).toEqual([before, at]);
    // Over without anybody having said that it began.
    expect(from(null, "done")).toEqual([null, at]);
    expect(from(before, "skipped")).toEqual([before, at]);
    expect(from(null, "skipped")).toEqual([null, null]);
    expect(from(before, "pending")).toEqual([null, null]);
    // Not over after all: it began when it began (D-420).
    expect(from(before, "in_progress")).toEqual([before, null]);
  });
});
