import {
  capitalised,
  countWord,
  isCheckMet,
  listInWords,
  readinessOf,
  type WorkedOutReadiness,
} from "@ampm/core";

import type { CheckRow } from "../readiness/checks.repository.js";
import { standingOf } from "../readiness/checks.view.js";

/** More than these are counted rather than named. */
const NAMED = 3;

/** How ready its checks make a function at this very moment, an exception whose time is up included (D-402). */
export const readinessNow = (checks: readonly CheckRow[], now: Date): WorkedOutReadiness =>
  readinessOf(checks.map((check) => standingOf(check, now)));

/**
 * What keeps a function from going live now, by the names of its checks; null when nothing does (AC-13.1).
 *
 * @example
 * holdingUp(checks, new Date()); // "“Fire permit” and “Sound check” are still open"
 */
export function holdingUp(checks: readonly CheckRow[], now: Date): string | null {
  const open = checks.filter((check) => check.isRequired && !isCheckMet(standingOf(check, now)));
  if (open.length === 0) return null;
  const named = open.slice(0, NAMED).map(({ title }) => `“${title}”`);
  const more = open.length - named.length;
  const rest = more > 0 ? [`${countWord(more)} more`] : [];
  const are = open.length === 1 ? "is" : "are";
  return `${capitalised(listInWords([...named, ...rest]))} ${are} still open`;
}
