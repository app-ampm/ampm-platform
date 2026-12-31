import type { KeptChange, PhoneStanding } from "@ampm/api-client";
import { clockTime, indiaMoment, type PhoneChange } from "@ampm/core";

import { WEDDING_ID } from "@/features/weddings/weddings.test-utils";

import { changeLine, sinceWords } from "./change-words";
import { stripWords } from "./strip-words";

/* AC-33.1 and AC-33.6: what a phone says of the signal, and of what it still has to send. */

/** A time in India, whatever the clock of the computer that runs this. */
const at = (day: number, hour: number, minute: number) =>
  indiaMoment(`2027-02-${day}`, [hour, minute].map((n) => String(n).padStart(2, "0")).join(":"));
const NOW = at(13, 21, 4);
const id = (n: number) => `0192f1a0-0000-7000-8000-00000000000${n}`;

const kept = (
  change: Partial<PhoneChange> | null,
  extra: Partial<KeptChange> = {},
): KeptChange => ({
  ...{ id: id(1), name: "Fire permit", wedding: "Rhea & Aarav" },
  change: change && ({ projectId: WEDDING_ID, happenedAt: at(13, 14, 5), ...change } as never),
  ...extra,
});
const done = kept({ kind: "check_mark", body: { status: "done", blockedReason: null } } as never);

const standing = (waiting = 0, notTaken = 0, opens = 2): PhoneStanding => ({
  opens,
  heardAt: at(13, 14, 5).toISOString(),
  signInEndsAt: null,
  waiting: Array.from({ length: waiting }, () => done),
  notTaken: Array.from({ length: notTaken }, () => ({ ...done, message: "Theirs stands." })),
});
const say = (isOnline: boolean, list: PhoneStanding | null, isSlow = false) =>
  stripWords({ isOnline, standing: list, isSlow, now: NOW })?.title;

describe("the strip over every page", () => {
  it("says since when there is no signal, and how much waits for one", () => {
    expect(say(false, standing())).toBe("No signal since 14:05. Your weddings still open.");
    expect(say(false, standing(1))).toBe("No signal since 14:05. 1 update saved on this phone.");
    expect(say(false, standing(3))).toBe("No signal since 14:05. 3 updates saved on this phone.");
  });

  it("says that a wedding opens only where one does (D-417)", () => {
    expect(say(false, standing(0, 0, 1))).toBe("No signal since 14:05. Your wedding still opens.");
    expect(say(false, standing(0, 0, 0))).toBe("No signal since 14:05. What’s open stays open.");
  });

  it("names another day, and says as before where nothing is kept", () => {
    const yesterday = { ...standing(), heardAt: at(12, 23, 40).toISOString() };
    expect(say(false, yesterday)).toMatch(/^No signal since Yesterday, 23:40\./);
    expect(say(false, null)).toBe("No signal. What’s open stays open.");
  });

  it("says with a signal only what isn't as it should be", () => {
    expect(say(true, standing())).toBeUndefined();
    expect(say(true, null)).toBeUndefined();
    expect(say(true, standing(2))).toBeUndefined();
    expect(say(true, standing(2), true)).toBe("2 updates are still being sent.");
    expect(say(true, standing(2, 1), true)).toBe("1 update wasn’t taken.");
  });
});

describe("a sign-in that is about to end (D-415)", () => {
  const ending = (day: number, hour: number, list = standing()) => ({
    ...list,
    signInEndsAt: at(day, hour, 0).toISOString(),
  });

  it("is said in its last three hours, and not before or after", () => {
    // The phone's own time, as its owner's watch has it.
    const ends = clockTime(at(13, 23, 0).toISOString());
    const words = `Your sign-in ends at ${ends}. Sign in again before then.`;
    expect(say(true, ending(13, 23))).toBe(words);
    expect(say(true, ending(14, 19))).toBeUndefined();
    expect(say(true, ending(13, 20))).toBeUndefined();
  });

  it("waits behind what matters more", () => {
    expect(say(false, ending(13, 23))).toMatch(/^No signal since/);
    expect(say(true, ending(13, 23, standing(0, 1)))).toBe("1 update wasn’t taken.");
    expect(say(true, ending(13, 23, standing(1)), true)).toBe("1 update is still being sent.");
  });
});

describe("one change as a line", () => {
  it("says when it was, of what, on which wedding, and what was done", () => {
    expect(changeLine(done, NOW)).toEqual({
      ...{ key: id(1), label: "14:05", title: "Fire permit" },
      detail: "Marked done, Rhea & Aarav",
    });
    expect(sinceWords(at(11, 9, 0).toISOString(), NOW)).toBe("11 February 2027, 09:00");
  });

  it("has AMPM's words where it wasn't taken, and goes without a name it doesn't know", () => {
    const given = kept({ kind: "incident_give" }, { name: null, wedding: null });
    expect(changeLine(given, NOW, "Theirs stands.")).toMatchObject({
      ...{ title: "An incident", detail: "Given to somebody. Theirs stands." },
    });
  });

  it("says of one that can't be read any more only what is known of it", () => {
    const gone = changeLine(kept(null, { wedding: null }), NOW, "You are no longer on it.");
    expect(gone).toMatchObject({ title: "Fire permit", detail: "You are no longer on it." });
    const unnamed = changeLine(kept(null, { name: null }), NOW);
    expect(unnamed.title).toBe("Something this version of the app can’t show");
  });

  it.each([
    [{ kind: "cue_move", body: { status: "in_progress", skipReason: null } }, "Started"],
    [{ kind: "cues_shift", body: { minutes: 5 } }, "Moved 5 minutes later"],
    [{ kind: "cues_shift", body: { minutes: -5 } }, "Moved 5 minutes earlier"],
    [{ kind: "shift_move", body: { status: "on_duty" } }, "Here"],
    [{ kind: "shift_move", body: { status: "off_duty" } }, "Gone"],
    [{ kind: "incident_report" }, "Reported"],
    [{ kind: "incident_note" }, "Written about"],
    [{ kind: "incident_move", body: { status: "resolved", text: "Tape" } }, "Marked fixed"],
    [{ kind: "task_move", body: { status: "completed" } }, "Marked done"],
    [{ kind: "arrival_mark", body: { isHere: true } }, "Marked as here"],
    [{ kind: "arrival_mark", body: { isHere: false } }, "Marked as not here yet"],
    [{ kind: "guests_in", body: { guestIds: ["a", "b"], isIn: true } }, "2 guests checked in"],
    [{ kind: "guests_in", body: { guestIds: ["a"], isIn: false } }, "One guest not in after all"],
  ])("puts %j in plain words", (change, words) => {
    expect(changeLine(kept(change as never, { wedding: null }), NOW).detail).toBe(words);
  });
});
