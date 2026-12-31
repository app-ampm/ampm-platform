import {
  capitalised,
  countWord,
  dayOfWeek,
  formatNearDay,
  formatShortDay,
  indiaClock,
  indiaDay,
  isCheckMet,
  isExcepted,
  listInWords,
  type CheckException,
  type FunctionChecks,
  type FunctionReadiness,
  type ReadinessCheck,
} from "@ampm/core";
import type { FactListItem, IconName, StatusTone } from "@ampm/ui";

import type { CheckOfFunction } from "./exception-form";
import { goldFunctionId } from "./function-moves";

/*
 * The words of the checks before a wedding's functions (TW-74, D-401, D-402). Times are India's, as the functions' own
 * are. No fetching.
 */

export interface StandingLook {
  readonly label: string;
  readonly tone: StatusTone;
  readonly icon: IconName;
}

const READINESS: Readonly<Record<FunctionReadiness, StandingLook>> = {
  not_started: { label: "Not started", tone: "neutral", icon: "alert-circle" },
  in_progress: { label: "Getting ready", tone: "info", icon: "alert-circle" },
  blocked: { label: "Stuck", tone: "danger", icon: "alert-circle" },
  ready: { label: "Ready", tone: "success", icon: "check-circle" },
  live: { label: "Going on now", tone: "success", icon: "activity" },
  completed: { label: "Over", tone: "neutral", icon: "check" },
};

/** How ready a function is, as its chip reads. */
export const readinessLook = (readiness: FunctionReadiness): StandingLook => READINESS[readiness];

/**
 * A moment for a chip or a table, on India's clock: "12 Feb, 18:30".
 *
 * @example
 * dueMoment("2027-02-12T13:00:00.000Z", new Date()); // "12 Feb, 18:30"
 */
export const dueMoment = (iso: string, now: Date): string =>
  `${formatShortDay(indiaDay(new Date(iso)), now, { day: "written" })}, ${indiaClock(iso)}`;

/** The same in a sentence, its month in full: "12 February, 18:30". */
export const momentWords = (iso: string, now: Date): string =>
  `${formatNearDay(indiaDay(new Date(iso)), now)}, ${indiaClock(iso)}`;

/** Whether nothing more is asked of a check at this moment. */
export const isMet = (check: ReadinessCheck, now: Date): boolean =>
  isCheckMet({ status: check.status, isExcepted: isExcepted(check.exception, now) });

export const isLateCheck = (check: ReadinessCheck, now: Date): boolean =>
  !isMet(check, now) && check.dueAt !== null && Date.parse(check.dueAt) < now.getTime();

/** One that is due before India's day is over, and not late yet. */
const isDueToday = (check: ReadinessCheck, now: Date): boolean =>
  !isMet(check, now) &&
  check.dueAt !== null &&
  !isLateCheck(check, now) &&
  indiaDay(new Date(check.dueAt)) === indiaDay(now);

/** Whose it is and by when: "Ritu, by 12 February, 18:30", "You" for the reader's own; "Nobody yet" where no one sees to it. */
export function checkFacts(check: ReadinessCheck, now: Date, readerId?: string): string {
  const { owner, dueAt, status, doneAt, doneBy, doneWith } = check;
  if (status === "done" && doneAt) {
    // Ticked by itself, as the thing behind it was tested (D-405).
    const how = doneWith ? `, with the test of ${doneWith}` : "";
    return `Done ${momentWords(doneAt, now)}${doneBy ? ` by ${doneBy}` : ""}${how}`;
  }
  if (status === "not_applicable") return "Left out";
  const isReaders = readerId !== undefined && owner?.userId === readerId;
  const whose = isReaders ? "You" : (owner?.name ?? "Nobody yet");
  if (dueAt === null) return whose;
  return `${whose}, ${isLateCheck(check, now) ? "was due" : "by"} ${momentWords(dueAt, now)}`;
}

/** The required checks of a function, and how many of them are met. */
export function requiredCount({ checks }: FunctionChecks, now: Date) {
  const required = (checks ?? []).filter(({ isRequired }) => isRequired);
  return { required: required.length, met: required.filter((check) => isMet(check, now)).length };
}

/** "8 of 10 ready". */
export const countWords = (entry: FunctionChecks, now: Date): string => {
  const { required, met } = requiredCount(entry, now);
  return `${met} of ${required} ready`;
};

/** Whether a function can't go live while this check stands as it does. */
export const stopsIt = (check: ReadinessCheck, now: Date): boolean =>
  check.isRequired && !isMet(check, now);

/** What comes next before a function: "Next: Stage plan", the soonest due first; undefined once nothing is open. */
export function nextWords({ checks }: FunctionChecks, now: Date): string | undefined {
  const [next] = (checks ?? [])
    .filter((check) => stopsIt(check, now))
    .sort((one, other) => (one.dueAt ?? "9").localeCompare(other.dueAt ?? "9"));
  return next ? `Next: ${next.title}` : undefined;
}

/** From here on they are counted rather than named. */
const NAMED = 2;

export interface GateNote {
  readonly icon: IconName;
  readonly title: string;
  readonly text: string;
}

/** Whether a function can go live, and what keeps it: "Fire permit and Sound check have to be done, or excused, first." */
export function gateNote(entry: FunctionChecks, now: Date): GateNote {
  const { readiness, checks, function: fn } = entry;
  const it = `The ${fn.name}`;
  if (readiness === "live") {
    const since = fn.wentLiveAt ? `on ${momentWords(fn.wentLiveAt, now)}` : "today";
    return { icon: "activity", title: `${it} is going on`, text: `It began ${since}.` };
  }
  if (readiness === "completed") {
    const at = fn.endedAt
      ? `It ended on ${momentWords(fn.endedAt, now)}.`
      : "Nothing is left to do.";
    return { icon: "check-circle", title: `${it} is over`, text: at };
  }
  const open = (checks ?? []).filter((check) => stopsIt(check, now));
  if (open.length === 0) {
    const text = "Each of its checks is done, or excused.";
    return { icon: "check-circle", title: `${it} can go live`, text };
  }
  const what =
    open.length <= NAMED
      ? listInWords(open.map(({ title }) => title))
      : `${countWord(open.length)} checks`;
  const have = open.length === 1 ? "has" : "have";
  return {
    icon: "alert-circle",
    title: `${it} can’t go live yet`,
    text: `${capitalised(what)} ${have} to be done, or excused, first. Then “Go live” opens.`,
  };
}

/** Over all of them: "One of four functions is ready"; undefined while none has its checks. */
export function readyWords(functions: readonly FunctionChecks[]): string | undefined {
  const started = functions.filter(({ checks }) => checks !== null);
  if (started.length === 0) return undefined;
  const ready = started.filter(({ readiness }) =>
    ["ready", "live", "completed"].includes(readiness),
  ).length;
  const all = `${countWord(functions.length)} ${functions.length === 1 ? "function" : "functions"}`;
  if (ready === 0) return capitalised(`none of ${all} ready yet`);
  if (ready === functions.length) return functions.length === 1 ? "It is ready" : "All are ready";
  return capitalised(`${countWord(ready)} of ${all} ready`);
}

/** Where an exception stands, for the check it is of; null for one that nobody has to know of any more. */
export function exceptionLine(exception: CheckException | null, now: Date): string | null {
  if (!exception) return null;
  const { status, until, answeredBy, answer } = exception;
  const by = answeredBy ?? "A Super Admin";
  if (isExcepted(exception, now)) return `${by} lets it wait until ${momentWords(until, now)}`;
  if (status === "asked") return "Waiting for a Super Admin’s answer";
  if (status === "refused") return `${by} said no: ${answer ?? ""}`;
  return `The exception ended on ${momentWords(until, now)}`;
}

/** When a function is: "Saturday 13 February, 19:30". */
export const functionWhen = ({ function: fn }: Pick<FunctionChecks, "function">): string =>
  [dayOfWeek(fn.functionDate), fn.startTime].filter(Boolean).join(", ");

/** What is asked for, for whoever answers: whose wish, why, until when and what covers for it. */
export function exceptionFacts(
  { function: fn, check }: CheckOfFunction,
  now: Date,
): readonly FactListItem[] {
  const { exception } = check;
  if (!exception) return [];
  return [
    { key: "for", label: "For", title: check.title, detail: `Before the ${fn.name}` },
    {
      key: "why",
      label: "Why",
      title: exception.reason,
      detail: exception.askedBy ? `${exception.askedBy} asks for it` : undefined,
    },
    { key: "until", label: "Until", title: momentWords(exception.until, now) },
    { key: "cover", label: "Covered by", title: exception.cover },
  ];
}

export interface CheckMarker extends StandingLook {
  readonly key: string;
}

/** The chips of a check: only what is out of the ordinary, since most are simply open or done. */
export function checkMarkers(check: ReadinessCheck, now: Date): readonly CheckMarker[] {
  const { status, isRequired, exception } = check;
  const markers: (CheckMarker | null)[] = [
    status === "blocked"
      ? { key: "stuck", label: "Stuck", tone: "danger", icon: "alert-circle" }
      : null,
    isLateCheck(check, now)
      ? { key: "late", label: "Late", tone: "danger", icon: "alert-circle" }
      : null,
    isDueToday(check, now)
      ? { key: "today", label: "Due today", tone: "danger", icon: "alert-circle" }
      : null,
    isExcepted(exception, now)
      ? { key: "excepted", label: "Allowed to wait", tone: "info", icon: "shield-check" }
      : null,
    isRequired ? null : { key: "optional", label: "Not a must", tone: "neutral", icon: "info" },
  ];
  return markers.filter((marker) => marker !== null);
}

export interface SortedChecks {
  /** What the function can't go live without. */
  readonly stops: readonly ReadinessCheck[];
  /** Still open, and holding nothing up: not a must, or allowed to wait. */
  readonly canWait: readonly ReadinessCheck[];
  readonly settled: readonly ReadinessCheck[];
}

/** The checks by what they mean for the function, each in the order of the list. */
export function sortedChecks(checks: readonly ReadinessCheck[], now: Date): SortedChecks {
  const isSettled = ({ status }: ReadinessCheck): boolean =>
    status === "done" || status === "not_applicable";
  const open = checks.filter((check) => !isSettled(check));
  return {
    stops: open.filter((check) => stopsIt(check, now)),
    canWait: open.filter((check) => !stopsIt(check, now)),
    settled: checks.filter(isSettled),
  };
}

/**
 * The function the page opens on: the one to go live now, or else the first with something in its way; then one that is
 * going on, one that is still to come, or the first of them.
 */
export function firstShown(functions: readonly FunctionChecks[], now: Date): string | undefined {
  const isAhead = ({ readiness }: FunctionChecks): boolean =>
    readiness !== "live" && readiness !== "completed";
  const ready = goldFunctionId(functions, now);
  if (ready !== null) return ready;
  const held = functions.find(
    (entry) => isAhead(entry) && (entry.checks ?? []).some((check) => stopsIt(check, now)),
  );
  const live = functions.find(({ readiness }) => readiness === "live");
  return (held ?? live ?? functions.find(isAhead) ?? functions[0])?.function.id;
}

/** Every exception somebody waits for an answer on, the soonest function first. */
export const askedFor = (functions: readonly FunctionChecks[]): readonly CheckOfFunction[] =>
  functions.flatMap(({ function: fn, checks }) =>
    (checks ?? [])
      .filter(({ exception }) => exception?.status === "asked")
      .map((check) => ({ function: fn, check })),
  );
