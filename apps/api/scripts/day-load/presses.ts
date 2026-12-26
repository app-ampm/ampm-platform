import { randomUUID } from "node:crypto";

import type { NewPhoneChange } from "@ampm/core";

import { newId } from "../../src/db/new-id.js";
import type { DayRole, LoadEvening, OnDuty } from "./evening.js";

/* Who presses what, and when, as parts of the evening: 0 is its beginning and 1 its end. */

/** Something done on a phone, with the id the phone gives it. */
export interface Press {
  /** What part of the evening is over. */
  readonly at: number;
  readonly id: string;
  readonly change: NewPhoneChange;
}

/** While these parts of the evening pass, a phone has no signal. */
export interface Dark {
  readonly from: number;
  readonly to: number;
}

/** Longer than the clashes take, so that each of them is made without a signal. */
export const DARK: Dark = { from: 0.3, to: 0.7 };
/** When the desk skips the first of the moments the crew will mark done, and how much later the crew does. */
const CLASH = { from: 0.42, step: 0.04, later: 0.02 };
/** Every tenth household comes past two doors at once. */
const BOTH_DOORS_EVERY = 10;
const REPORTS = 4;
const REPORTERS: readonly DayRole[] = ["hospitality", "vendor_coordinator", "creative"];

const spread = (index: number, of: number): number => 0.03 + (0.94 * (index + 0.5)) / of;

const doorsOf = ({ team }: LoadEvening): readonly OnDuty[] =>
  team.filter(({ role }) => role === "rsvp_team");

function atTheDoor(evening: LoadEvening, person: OnDuty): Press[] {
  const { weddingId: projectId, functionId: recordId, homes } = evening;
  const doors = doorsOf(evening);
  const door = doors.indexOf(person);
  if (door < 0) return [];
  return homes.flatMap((guestIds, index) => {
    const isBoth = index % BOTH_DOORS_EVERY === 0;
    const isHere = index % doors.length === door || (isBoth && (index + 1) % doors.length === door);
    if (!isHere) return [];
    const body = { guestIds: [...guestIds], isIn: true };
    const change = { kind: "guests_in", projectId, recordId, body } as const;
    return [{ at: spread(index, homes.length), id: randomUUID(), change }];
  });
}

const doneWith = (projectId: string, recordId: string): NewPhoneChange => ({
  ...{ kind: "cue_move", projectId, recordId, seen: "pending" },
  body: { status: "done", skipReason: null },
});

function theirCues({ weddingId, cues }: LoadEvening, person: OnDuty): Press[] {
  const clashes = cues.filter(({ isClash }) => isClash);
  const calm = cues.filter(({ isClash }) => !isClash);
  const isTheirs = ({ ownerId }: { readonly ownerId: string }) => ownerId === person.id;
  return [
    ...calm.map((cue, index) => ({ cue, at: spread(index, calm.length) })),
    ...clashes.map((cue, index) => ({ cue, at: skipsAt(index) + CLASH.later })),
  ]
    .filter(({ cue }) => isTheirs(cue))
    .map(({ cue, at }) => ({ at, id: randomUUID(), change: doneWith(weddingId, cue.id) }));
}

/** When the desk skips the clash of this number. */
export const skipsAt = (index: number): number => CLASH.from + index * CLASH.step;

/** Things that go wrong, each reported and written about a moment later. */
function theirReports({ weddingId: projectId, functionId }: LoadEvening, person: OnDuty): Press[] {
  if (!REPORTERS.includes(person.role)) return [];
  return Array.from({ length: REPORTS }, (_, index): Press[] => {
    const at = spread(index, REPORTS) + Math.random() * 0.05;
    const id = newId();
    const title = `Load report ${index + 1} of ${person.id}`;
    const said = { functionId, title, description: null, holder: null } as const;
    const report: NewPhoneChange = {
      ...{ kind: "incident_report", projectId },
      body: { ...said, category: "other", severity: "medium" },
    };
    const body = { text: `More about ${id}` };
    const note: NewPhoneChange = { kind: "incident_note", projectId, recordId: id, body };
    return [
      { at, id, change: report },
      { at: at + 0.01, id: randomUUID(), change: note },
    ];
  }).flat();
}

const onDuty = ({ weddingId: projectId }: LoadEvening, { shiftId }: OnDuty): Press => ({
  ...{ at: Math.random() * 0.02, id: randomUUID() },
  change: {
    ...{ kind: "shift_move", projectId, recordId: shiftId, seen: "confirmed" },
    body: { status: "on_duty" },
  },
});

/** Everything one of the crew does on their phone tonight, in order. */
export const pressesOf = (evening: LoadEvening, person: OnDuty): readonly Press[] =>
  [
    onDuty(evening, person),
    ...atTheDoor(evening, person),
    ...theirCues(evening, person),
    ...theirReports(evening, person),
  ].sort((one, other) => one.at - other.at);
