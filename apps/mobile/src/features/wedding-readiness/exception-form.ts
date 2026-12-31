import {
  CLOCK_TIME,
  functionStartsAt,
  indiaClock,
  indiaDay,
  indiaMoment,
  isIsoDate,
  type FunctionChecks,
  type ReadinessCheck,
} from "@ampm/core";

import { withoutNul } from "@/features/hotels-admin/hotel-form-fields";

/*
 * What asking to go live without a check holds, and what a Super Admin's answer does (AC-13.2, D-402). Its time is
 * India's, as its function's is. No fetching.
 */

/** A check and the function it holds up. */
export interface CheckOfFunction {
  readonly function: FunctionChecks["function"];
  readonly check: ReadinessCheck;
}

export interface AskDraft {
  readonly reason: string;
  readonly cover: string;
  readonly day: string;
  readonly time: string;
}

export const ASK_LABELS = {
  reason: "Why it can’t be done in time",
  cover: "What covers for it meanwhile",
  day: "Until",
  time: "Time",
} as const;
export type AskField = keyof typeof ASK_LABELS;
export type AskErrors = Readonly<Record<AskField, string | undefined>>;

export interface AnswerDraft extends Pick<AskDraft, "day" | "time"> {
  readonly answer: string;
}

export const ANSWER_LABELS = { answer: "Your reason", day: "Until", time: "Time" } as const;
export type AnswerField = keyof typeof ANSWER_LABELS;
export const ANSWER_ORDER = Object.keys(ANSWER_LABELS) as readonly AnswerField[];
export type AnswerErrors = Readonly<Record<AnswerField, string | undefined>>;

const NOTHING = { reason: "", cover: "", day: "", time: "" } as const;

const clockOf = (moment: Date) => ({ day: indiaDay(moment), time: indiaClock(moment) });

/** Two hours past the start: long enough for the function to go live, too short to be forgotten. */
const PAST_START_MS = 2 * 60 * 60 * 1000;

/** What was said the last time it was asked for, until shortly after the function starts. */
export function askDraft(target: CheckOfFunction | null): AskDraft {
  if (!target) return NOTHING;
  const { exception } = target.check;
  const start = functionStartsAt(target.function).getTime();
  return {
    reason: exception?.reason ?? "",
    cover: exception?.cover ?? "",
    ...clockOf(new Date(start + PAST_START_MS)),
  };
}

export function answerDraft(target: CheckOfFunction | null): AnswerDraft {
  const until = target?.check.exception?.until;
  return { answer: "", ...(until ? clockOf(new Date(until)) : { day: "", time: "" }) };
}

const isBlank = (text: string): boolean => withoutNul(text).trim() === "";

function momentErrors({ day, time }: Pick<AskDraft, "day" | "time">, now: Date) {
  const isDay = isIsoDate(day);
  const isTime = CLOCK_TIME.test(time);
  const isPast = isDay && isTime && indiaMoment(day, time) <= now;
  return {
    day: isDay ? undefined : "Choose the day",
    time: isPast ? "That time has passed" : isTime ? undefined : "Enter a time, such as 21:30",
  };
}

export const askErrors = (draft: AskDraft, now: Date): AskErrors => ({
  reason: isBlank(draft.reason) ? "Say why it can’t be done in time" : undefined,
  cover: isBlank(draft.cover) ? "Say what covers for it meanwhile" : undefined,
  ...momentErrors(draft, now),
});

/** What is asked for, and for which of the checks it could be. */
export interface AskOfDraft extends AskDraft {
  /** Null until one is chosen, where there are several. */
  readonly checkId: string | null;
}

export const ASK_OF_LABELS = { checkId: "Which check", ...ASK_LABELS } as const;
export type AskOfField = keyof typeof ASK_OF_LABELS;
export const ASK_OF_ORDER = Object.keys(ASK_OF_LABELS) as readonly AskOfField[];
export type AskOfErrors = Readonly<Record<AskOfField, string | undefined>>;

/** One check is asked for at once; of several, all of one function, one is chosen first. */
export function askOfDraft(among: readonly CheckOfFunction[] | null): AskOfDraft {
  const [first = null, ...others] = among ?? [];
  const draft = askDraft(first);
  if (others.length === 0) return { ...draft, checkId: first?.check.id ?? null };
  return { ...draft, reason: "", cover: "", checkId: null };
}

/** Choosing one: what was said of it the last time fills what is still empty. */
export function askOfPicked(draft: AskOfDraft, target: CheckOfFunction): Partial<AskOfDraft> {
  const { reason, cover } = askDraft(target);
  return {
    checkId: target.check.id,
    reason: isBlank(draft.reason) ? reason : draft.reason,
    cover: isBlank(draft.cover) ? cover : draft.cover,
  };
}

export const askOfErrors = (draft: AskOfDraft, now: Date): AskOfErrors => ({
  checkId: draft.checkId === null ? "Choose the check" : undefined,
  ...askErrors(draft, now),
});

/** A no needs its reason alone; a yes says until when. */
export const answerErrors = (draft: AnswerDraft, isAllowed: boolean, now: Date): AnswerErrors => ({
  answer: isBlank(draft.answer) ? "Say why" : undefined,
  ...(isAllowed ? momentErrors(draft, now) : { day: undefined, time: undefined }),
});

const untilSent = ({ day, time }: Pick<AskDraft, "day" | "time">): string =>
  indiaMoment(day, time).toISOString();

export const askBody = (draft: AskDraft, { version }: ReadinessCheck) => ({
  reason: withoutNul(draft.reason).trim(),
  cover: withoutNul(draft.cover).trim(),
  until: untilSent(draft),
  version,
});

export const answerBody = (
  draft: AnswerDraft,
  isAllowed: boolean,
  { version }: ReadinessCheck,
) => ({
  isAllowed,
  answer: withoutNul(draft.answer).trim(),
  ...(isAllowed ? { until: untilSent(draft) } : {}),
  version,
});
