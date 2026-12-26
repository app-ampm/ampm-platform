import {
  capitalised,
  countWord,
  dayOfWeek,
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
  not_started: { label: "Not started", tone: "neutral", icon: "clock" },
  in_progress: { label: "Getting ready", tone: "info", icon: "clock" },
  blocked: { label: "Stuck", tone: "danger", icon: "alert-circle" },
  ready: { label: "Ready", tone: "success", icon: "check-circle" },
  live: { label: "Going on now", tone: "success", icon: "activity" },
  completed: { label: "Over", tone: "neutral", icon: "check" },
};

/** How ready a function is, as its chip reads. */
export const readinessLook = (readiness: FunctionReadiness): StandingLook => READINESS[readiness];

/**
 * A moment as the team reads it, on India's clock: "12 Feb, 18:30".
 *
 * @example
 * dueMoment("2027-02-12T13:00:00.000Z", new Date()); // "12 Feb, 18:30"
 */
export const dueMoment = (iso: string, now: Date): string =>
  `${formatShortDay(indiaDay(new Date(iso)), now, { day: "written" })}, ${indiaClock(iso)}`;

/** Whether nothing more is asked of a check at this moment. */
export const isMet = (check: ReadinessCheck, now: Date): boolean =>
  isCheckMet({ status: check.status, isExcepted: isExcepted(check.exception, now) });

export const isLateCheck = (check: ReadinessCheck, now: Date): boolean =>
  !isMet(check, now) && check.dueAt !== null && Date.parse(check.dueAt) < now.getTime();

/** Whose it is and by when: "Ritu, by 12 Feb, 18:30"; "Nobody yet" where no one sees to it. */
export function checkFacts(check: ReadinessCheck, now: Date): string {
  const { owner, dueAt, status, doneAt, doneBy, doneWith } = check;
  if (status === "done" && doneAt) {
    // Ticked by itself, as the thing behind it was tested (D-405).
    const how = doneWith ? `, with the test of ${doneWith}` : "";
    return `Done ${dueMoment(doneAt, now)}${doneBy ? ` by ${doneBy}` : ""}${how}`;
  }
  if (status === "not_applicable") return "Left out";
  const whose = owner?.name ?? "Nobody yet";
  if (dueAt === null) return whose;
  return `${whose}, ${isLateCheck(check, now) ? "was due" : "by"} ${dueMoment(dueAt, now)}`;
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

/** From here on they are counted rather than named. */
const NAMED = 2;

/** What keeps a function from going live: "The Fire permit and the Sound check are still open.", or that nothing does. */
export function gateWords(entry: FunctionChecks, now: Date): string {
  const { readiness, checks, function: fn } = entry;
  if (readiness === "live") {
    return `It has been going on since ${fn.wentLiveAt ? dueMoment(fn.wentLiveAt, now) : "today"}.`;
  }
  if (readiness === "completed") {
    return fn.endedAt ? `It ended ${dueMoment(fn.endedAt, now)}.` : "It is over.";
  }
  const open = (checks ?? []).filter((check) => check.isRequired && !isMet(check, now));
  if (open.length === 0) return "Nothing keeps it from going live.";
  const what =
    open.length <= NAMED
      ? listInWords(open.map(({ title }) => title))
      : `${countWord(open.length)} checks`;
  const are = open.length === 1 ? "is" : "are";
  return `${capitalised(what)} ${are} still open, so it can’t go live yet.`;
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
  if (isExcepted(exception, now)) return `${by} lets it wait until ${dueMoment(until, now)}`;
  if (status === "asked") return "Waiting for a Super Admin’s answer";
  if (status === "refused") return `${by} said no: ${answer ?? ""}`;
  return `The exception ended ${dueMoment(until, now)}`;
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
    { key: "until", label: "Until", title: dueMoment(exception.until, now) },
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
    isLateCheck(check, now) ? { key: "late", label: "Late", tone: "warning", icon: "clock" } : null,
    isExcepted(exception, now)
      ? { key: "excepted", label: "Allowed to wait", tone: "info", icon: "shield-check" }
      : null,
    isRequired ? null : { key: "optional", label: "Not a must", tone: "neutral", icon: "info" },
  ];
  return markers.filter((marker) => marker !== null);
}

/** The checks still to see to, and those that hold nothing up any more, each in the order of the list. */
export function openAndSettled(checks: readonly ReadinessCheck[]) {
  const isSettled = ({ status }: ReadinessCheck): boolean =>
    status === "done" || status === "not_applicable";
  return {
    open: checks.filter((check) => !isSettled(check)),
    settled: checks.filter(isSettled),
  };
}

/** Every exception somebody waits for an answer on, the soonest function first. */
export const askedFor = (functions: readonly FunctionChecks[]): readonly CheckOfFunction[] =>
  functions.flatMap(({ function: fn, checks }) =>
    (checks ?? [])
      .filter(({ exception }) => exception?.status === "asked")
      .map((check) => ({ function: fn, check })),
  );
