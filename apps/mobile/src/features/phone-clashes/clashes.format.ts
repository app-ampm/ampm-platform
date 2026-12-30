import {
  capitalised,
  countWord,
  indiaClock,
  isKind,
  PHONE_CLASHES_AT_ONCE,
  type CheckStatus,
  type CueStatus,
  type IncidentStatus,
  type PhoneClash,
  type ShiftStatus,
  type TaskStatus,
} from "@ampm/core";
import type { Href } from "expo-router";

import { arrivalsHref } from "@/features/arrivals/arrivals.format";
import { checkInHref } from "@/features/check-ins/check-ins.format";
import { recordName, sinceWords, whatWasDone } from "@/features/day-phone/change-words";
import { taskHref } from "@/features/tasks/tasks.format";
import {
  weddingIncidentsHref,
  weddingReadinessHref,
  weddingRosterHref,
  weddingRunOfShowHref,
} from "@/features/weddings/weddings.format";

/* An update from a phone that wasn't taken, in words (AC-33.3, D-415). No fetching. */

const CHECK: Readonly<Record<CheckStatus, string>> = {
  ...{ pending: "open", blocked: "stuck", done: "done", not_applicable: "not needed" },
};
const CUE: Readonly<Record<CueStatus, string>> = {
  ...{ pending: "not started", in_progress: "going on", done: "finished", skipped: "skipped" },
};
const INCIDENT: Readonly<Record<IncidentStatus, string>> = {
  ...{ open: "open", assigned: "with somebody", in_progress: "being seen to" },
  ...{ escalated: "taken up", resolved: "fixed", closed: "closed" },
};
const TASK: Readonly<Record<TaskStatus, string>> = {
  ...{ not_started: "not started", in_progress: "started", blocked: "stuck" },
  ...{ completed: "done", cancelled: "cancelled" },
};

const SHIFT: Readonly<Record<ShiftStatus, string>> = {
  ...{ planned: "back to come", confirmed: "back to come", cancelled: "taken off" },
  ...{ on_duty: "on", off_duty: "over" },
};

/** Where a record stood, by the kind of change; an arrival and what is only added are never overtaken. */
const STANDS: Partial<
  Record<NonNullable<PhoneClash["change"]>["kind"], Readonly<Record<string, string>>>
> = {
  check_mark: CHECK,
  cue_move: CUE,
  incident_move: INCIDENT,
  shift_move: SHIFT,
  task_move: TASK,
};

/**
 * The heading over them.
 *
 * @example
 * clashesTitle(1); // "One update from a phone wasn’t taken"
 */
export const clashesTitle = (count: number): string =>
  count === 1
    ? "One update from a phone wasn’t taken"
    : `${capitalised(countWord(count))} updates from phones weren’t taken`;

/**
 * What is said under a list that is full; null for every other.
 *
 * @example
 * fullWords(100); // "These are the last 100. If there are more, they come up as you look at these."
 */
export const fullWords = (count: number): string | null =>
  count < PHONE_CLASHES_AT_ONCE
    ? null
    : `These are the last ${count}. If there are more, they come up as you look at these.`;

/** What had it when the update came in: "It was already skipped.", "Kabir Anand had it by then." */
function stoodWords({ change, stands }: PhoneClash): string | null {
  if (change === null || !stands) return null;
  if (change.kind === "incident_give") {
    return stands === "Nobody has it" ? "Nobody had it by then." : `${stands} had it by then.`;
  }
  if (change.kind === "cues_shift") return `It was at ${indiaClock(stands)} by then.`;
  const word = STANDS[change.kind]?.[stands];
  return word === undefined ? null : `It was already ${word}.`;
}

/** What was written with it, which is nowhere else now. */
function wordsOf({ change }: PhoneClash): string | null {
  if (change === null) return null;
  if (isKind(change, "check_mark") || isKind(change, "task_move"))
    return change.body.blockedReason ?? null;
  if (isKind(change, "cue_move")) return change.body.skipReason;
  if (isKind(change, "incident_note") || isKind(change, "incident_move")) return change.body.text;
  if (isKind(change, "incident_report")) return change.body.description;
  return null;
}

/** Where the record is, to put it right; null where this version doesn't know what it is of. */
function hrefOf({ change }: PhoneClash): Href | null {
  if (change === null) return null;
  const { projectId } = change;
  switch (change.kind) {
    case "check_mark":
      return weddingReadinessHref(projectId);
    case "cue_move":
    case "cues_shift":
      return weddingRunOfShowHref(projectId);
    case "shift_move":
      return weddingRosterHref(projectId);
    case "task_move":
      return taskHref(change.recordId);
    case "arrival_mark":
      return arrivalsHref(projectId);
    case "guests_in":
      return checkInHref(projectId);
    default:
      return weddingIncidentsHref(projectId);
  }
}

export interface ClashLine {
  readonly title: string;
  /** What was done on the phone, by whom and when. */
  readonly what: string;
  /** Why it wasn't taken. */
  readonly why: string;
  /** What its maker wrote with it. */
  readonly words: string | null;
  readonly href: Href | null;
}

/**
 * One of them as a line, with the way to the record.
 *
 * @example
 * clashLine(clash, now).what; // "Finished by Hanna Roy, 14:05"
 */
export function clashLine(clash: PhoneClash, now: Date): ClashLine {
  const { change, madeBy, happenedAt, outcome, message, of } = clash;
  const done = change === null ? "Changed" : whatWasDone(change);
  const words = wordsOf(clash);
  const why =
    outcome === "clashed"
      ? ["Somebody else was faster, and theirs stands.", stoodWords(clash)]
      : [message ?? "It couldn’t be done."];
  return {
    title: of ?? (change === null ? "Something on this wedding" : recordName(change.kind)),
    what: `${done} by ${madeBy.name}, ${sinceWords(happenedAt, now)}`,
    why: why.filter(Boolean).join(" "),
    words: words === null ? null : `“${words}”`,
    href: hrefOf(clash),
  };
}
