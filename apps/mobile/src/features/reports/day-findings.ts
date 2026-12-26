import { capitalised, countWord, type ClosingReport, type FunctionReport } from "@ampm/core";

import { counted, isAre, sentences, someOf } from "./finding-words";

/* What the two reports on running and closing weddings say in their titles and notes (D-430). No React, no fetching. */

type Functions = FunctionReport["summary"];
type Closing = ClosingReport["summary"];

/**
 * How many of the functions to come are ready; once all have begun, how many began when they should have.
 *
 * @example
 * functionsFinding(summary); // "Two of five functions to come are ready"
 */
export function functionsFinding({ toCome, ready, begun, late }: Functions): string {
  if (toCome > 0) {
    if (ready === 0) return "No function to come is ready yet";
    const some = someOf(ready, toCome, "function to come", "functions to come");
    return capitalised(`${some} ${isAre(ready)} ready`);
  }
  if (late === 0) return "Every function began on time";
  return capitalised(`${someOf(late, begun, "function", "functions")} began late`);
}

/** What came of those that have begun, while others are still to come. */
export function functionsNote({ toCome, begun, late }: Functions): string | null {
  if (toCome === 0 || begun === 0) return null;
  const began = `${capitalised(counted(begun, "function", "functions"))} began already`;
  if (late === 0) return `${began}, on time.`;
  return begun === 1 ? `${began}, late.` : `${began}, ${countWord(late)} of them late.`;
}

/**
 * How many weddings have something somebody still has to see to.
 *
 * @example
 * closingFinding(summary); // "Two of five weddings have something open"
 */
export function closingFinding({ weddings, withOpen }: Closing): string {
  if (withOpen === 0) return "Nothing is open on any wedding";
  const some = someOf(withOpen, weddings, "wedding", "weddings");
  return capitalised(`${some} ${withOpen === 1 ? "has" : "have"} something open`);
}

export function closingNote({ closing, accountsToApprove }: Closing): string | null {
  const beingClosed = capitalised(counted(closing, "wedding", "weddings"));
  const accounts = capitalised(counted(accountsToApprove, "final account", "final accounts"));
  return sentences(
    closing === 0 ? null : `${beingClosed} ${isAre(closing)} being closed.`,
    accountsToApprove === 0 ? null : `${accounts} ${isAre(accountsToApprove)} not approved yet.`,
  );
}
