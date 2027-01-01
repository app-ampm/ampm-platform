import { keptPartsFor } from "@ampm/api-client";
import { capitalised, listInWords, type MeResponse } from "@ampm/core";

import { hasStaffArea } from "@/navigation/staff-areas";

/* What of a wedding's day opens on somebody's phone without a signal, and what doesn't (AmOffline, D-412). */

type KeptPart = ReturnType<typeof keptPartsFor>[number];

/** The pages that stand in one line, in the order of a day. */
const LINES: readonly (readonly (readonly [KeptPart, string])[])[] = [
  [["/run-of-show", "the run of show"]],
  [["/check-ins", "the guest list and check-in"]],
  [
    ["/roster", "the roster"],
    ["/readiness", "checks"],
    ["/incidents", "incidents"],
  ],
  [["/travel", "who arrives"]],
  [["/production", "the artists and the stage"]],
];

/**
 * What goes on without a signal, a line each: only what this person's phone really keeps, so a role reads nothing of a page
 * that isn't theirs.
 *
 * @example
 * worksHere(me); // ["Run of show", "Guest list and check-in", "Roster, checks and incidents", "Your own tasks"]
 */
export function worksHere(me: MeResponse): readonly string[] {
  const kept = new Set<KeptPart>(keptPartsFor(me));
  const lines = LINES.map((line) =>
    listInWords(line.filter(([part]) => kept.has(part)).map(([, words]) => words)),
  );
  return [...lines, "your own tasks"]
    .filter((words) => words !== "")
    .map((words) => capitalised(words.replace(/^the /, "")));
}

export interface NeedsLine {
  readonly key: string;
  readonly title: string;
  readonly detail?: string | undefined;
}

/** What only opens with a signal, of what is this person's. */
export const needsSignalFor = (me: MeResponse): readonly NeedsLine[] => [
  ...(hasStaffArea(me, "guests")
    ? [{ key: "papers", title: "ID papers", detail: "They’re never kept on a phone" }]
    : []),
  ...(hasStaffArea(me, "chat") ? [{ key: "chat", title: "Messages to the family" }] : []),
];
