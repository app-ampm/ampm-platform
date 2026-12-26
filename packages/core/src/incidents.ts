import {
  INCIDENT_TITLE_MAX,
  incidentSeverity,
  type Incident,
  type IncidentLineKind,
  type IncidentPolicy,
  type IncidentSeverity,
  type IncidentStatus,
} from "./schemas/incidents";

/*
 * What follows from an incident as it stands (D-411), for the server and the app alike: which are still to fix, the
 * order they are looked at in, when one goes up, and how what somebody types becomes a title.
 */

const MINUTE_MS = 60_000;
const FIXED: readonly IncidentStatus[] = ["resolved", "closed"];

/**
 * Whether it is still to fix.
 *
 * @example
 * isIncidentOpen("escalated"); // true: it went up, and nobody fixed it yet
 */
export const isIncidentOpen = (status: IncidentStatus): boolean => !FIXED.includes(status);

/**
 * Whether it is one of the two that go up when nobody has it, and that everybody hears of at once.
 *
 * @example
 * isIncidentSerious("medium"); // false
 */
export const isIncidentSerious = (severity: IncidentSeverity): boolean =>
  severity === "high" || severity === "critical";

const LINE_KINDS: Readonly<Partial<Record<IncidentStatus, IncidentLineKind>>> = {
  in_progress: "started",
  escalated: "went_up",
  resolved: "fixed",
  closed: "closed",
};

/**
 * What a move writes among an incident's lines. It doesn't move to `open` or `assigned` but by being opened again.
 *
 * @example
 * lineKindOf("resolved"); // "fixed"
 */
export const lineKindOf = (to: IncidentStatus): IncidentLineKind => LINE_KINDS[to] ?? "reopened";

/** How bad, as a number that sorts. */
const weightOf = (severity: IncidentSeverity): number => incidentSeverity.options.indexOf(severity);

/**
 * Those still to fix, the worst first and of two as bad the one that waits longest, and then the fixed ones, the last
 * fixed first.
 */
export function incidentsInOrder(incidents: readonly Incident[]): {
  readonly open: Incident[];
  readonly fixed: Incident[];
} {
  const open = incidents
    .filter(({ status }) => isIncidentOpen(status))
    .sort(
      (a, b) =>
        weightOf(b.severity) - weightOf(a.severity) || a.reportedAt.localeCompare(b.reportedAt),
    );
  const fixed = incidents
    .filter(({ status }) => !isIncidentOpen(status))
    .sort((a, b) => (b.fixedAt ?? "").localeCompare(a.fixedAt ?? ""));
  return { open, fixed };
}

/**
 * After how many minutes one goes up that nobody was given; null for one that never does by itself.
 *
 * @example
 * minutesBeforeUp("high", { criticalMinutes: 10, highMinutes: 15 }); // 15
 */
export function minutesBeforeUp(severity: IncidentSeverity, policy: IncidentPolicy): number | null {
  if (severity === "critical") return policy.criticalMinutes;
  return severity === "high" ? policy.highMinutes : null;
}

/** When one goes up that has been nobody's since then. */
export function goesUpAt(
  { severity, openSince }: { readonly severity: IncidentSeverity; readonly openSince: Date },
  policy: IncidentPolicy,
): Date | null {
  const minutes = minutesBeforeUp(severity, policy);
  return minutes === null ? null : new Date(openSince.getTime() + minutes * MINUTE_MS);
}

/** Its first sentence or line, unless that is only a word or two such as "Mr.", and the rest. */
const FIRST_AND_REST = /^(.{12,}?)(?:(?<=[.!?])\s+|\s*\n\s*)(\S[\s\S]*)$/;

/**
 * What somebody typed in one go, as a title and the rest: its first sentence names it. A very long one is cut at a word
 * for the title, and stands whole beneath it.
 *
 * @example
 * incidentWords("Stage lights flicker. The power strip near the DJ is warm.");
 * // { title: "Stage lights flicker", description: "The power strip near the DJ is warm." }
 */
export function incidentWords(typed: string): {
  readonly title: string;
  readonly description: string | null;
} {
  const text = typed.trim();
  const [, sentence = text, rest = null] = FIRST_AND_REST.exec(text) ?? [];
  const title = sentence.replace(/\.$/, "");
  if (title.length <= INCIDENT_TITLE_MAX) return { title, description: rest };
  const cut = title.slice(0, INCIDENT_TITLE_MAX - 1);
  const word = cut.lastIndexOf(" ");
  return { title: `${word > 0 ? cut.slice(0, word) : cut}…`, description: text };
}
