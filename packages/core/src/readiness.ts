import { indiaMoment } from "./dates";
import type { CheckException, CheckStatus } from "./schemas/readiness";
import type { FunctionReadiness } from "./schemas/wedding-functions";

/*
 * How ready a function is, worked out from its checks (module F, A-26, AC-13.3). Nobody sets it by hand: the server
 * writes down what this answers, and the app shows the same.
 */

/** Where the checks alone can put a function; `live` and `completed` are set on the day. */
export type WorkedOutReadiness = Exclude<FunctionReadiness, "live" | "completed">;

/** What of a check decides whether it holds a function up. */
export interface CheckStanding {
  readonly status: CheckStatus;
  readonly isRequired: boolean;
  /** A Super Admin's leave to go live without it stands (`isExcepted`). */
  readonly isExcepted: boolean;
}

/** When a function begins for a check that is due so long before it, while nobody has said its time. */
const NOON = "12:00";
const MINUTE_MS = 60_000;

/**
 * Whether an exception stands at this moment: allowed, with time left.
 *
 * @example
 * isExcepted(check.exception, new Date());
 */
export const isExcepted = (
  exception: Pick<CheckException, "status" | "until"> | null,
  now: Date,
): boolean => exception?.status === "allowed" && Date.parse(exception.until) > now.getTime();

/** A check that holds nothing up: done, left out because it does not apply, or excepted for now. */
export const isCheckMet = (check: Pick<CheckStanding, "status" | "isExcepted">): boolean =>
  check.status === "done" || check.status === "not_applicable" || check.isExcepted;

/**
 * Where a function's checks put it. Every required check must be met for it to be ready; one that is stuck shows as
 * blocked before anything else does. A function with no checks has not started.
 *
 * @example
 * const stuck = { status: "blocked", isRequired: true, isExcepted: false } as const;
 * readinessOf([stuck]); // "blocked"; "ready" once `isExcepted`
 */
export function readinessOf(checks: readonly CheckStanding[]): WorkedOutReadiness {
  if (checks.length === 0) return "not_started";
  const required = checks.filter(({ isRequired }) => isRequired);
  if (required.some((check) => check.status === "blocked" && !check.isExcepted)) return "blocked";
  if (required.every(isCheckMet)) return "ready";
  return checks.some(isCheckMet) ? "in_progress" : "not_started";
}

/** When a check is due: a moment somebody chose, or so many minutes before its function starts. */
export interface CheckDue {
  readonly dueAt: string | null;
  readonly minutesBefore: number | null;
}

/** When a function starts, on the clock in India. */
export interface FunctionStart {
  readonly functionDate: string;
  readonly startTime: string | null;
}

/** The moment a function starts; noon of its day while nobody has said a time. */
export const functionStartsAt = ({ functionDate, startTime }: FunctionStart): Date =>
  indiaMoment(functionDate, startTime ?? NOON);

/**
 * The moment a check is due; null for one that has no time. One counted from the start of its function moves with it.
 *
 * @example
 * checkDueAt({ dueAt: null, minutesBefore: 60 }, { functionDate: "2027-02-13", startTime: "19:30" });
 * // "2027-02-13T13:00:00.000Z": 18:30 in India
 */
export function checkDueAt(
  { dueAt, minutesBefore }: CheckDue,
  start: FunctionStart,
): string | null {
  if (dueAt !== null) return dueAt;
  if (minutesBefore === null) return null;
  const due = functionStartsAt(start).getTime() - minutesBefore * MINUTE_MS;
  return new Date(due).toISOString();
}
