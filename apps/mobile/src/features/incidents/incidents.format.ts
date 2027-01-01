import {
  countWord,
  indiaClock,
  indiaDay,
  lastingWords,
  type DayFunction,
  type Incident,
  type IncidentCategory,
  type IncidentLine,
  type IncidentSeverity,
} from "@ampm/core";
import type { ChoiceTile, FactListItem, NumberedListItem } from "@ampm/ui";

import { dueMoment } from "@/features/wedding-readiness/readiness.format";

/*
 * The words of what goes wrong at a wedding (TW-75, D-411): how bad it is, who has it, how long it took and what was done.
 * Times are India's. No fetching.
 */

export const CATEGORY_TILES: readonly ChoiceTile<IncidentCategory>[] = [
  { value: "guest", label: "Guest", icon: "user" },
  { value: "vendor", label: "Vendor", icon: "truck" },
  { value: "venue", label: "Venue", icon: "landmark" },
  { value: "safety", label: "Safety", icon: "siren" },
  { value: "transport", label: "Cars", icon: "car" },
  { value: "other", label: "Other", icon: "more" },
];

export const SEVERITY_TILES: readonly ChoiceTile<IncidentSeverity>[] = [
  { value: "low", label: "Low", hint: "Log it" },
  { value: "medium", label: "Medium", hint: "Fix it soon" },
  { value: "high", label: "High", hint: "Can’t wait" },
  { value: "critical", label: "Critical", hint: "Danger" },
];

const HEARD_AT_ONCE =
  "Whoever runs the wedding hears of it at once, and the Super Admins if nobody has it in time.";

/** Who hears of one as bad as this, and when. */
export const SEVERITY_WORDS: Readonly<Record<IncidentSeverity, string>> = {
  low: "Nobody is told. It is on the list.",
  medium: "Whoever runs the wedding is told.",
  high: HEARD_AT_ONCE,
  critical: `For danger to people or to the function. ${HEARD_AT_ONCE}`,
};

export const SEVERITY_LABELS: Readonly<Record<IncidentSeverity, string>> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  critical: "Critical",
};

const ASKS: Readonly<Record<IncidentSeverity, string>> = {
  low: "log it",
  medium: "fix it soon",
  high: "can’t wait",
  critical: "danger",
};
/** How bad one is, and what that asks for: "High, can’t wait". */
export const badWords = ({ severity }: Pick<Incident, "severity">): string =>
  `${SEVERITY_LABELS[severity]}, ${ASKS[severity]}`;

const MINUTE_MS = 60_000;
const HOUR = 60;
const DAY = 24 * HOUR;

const minutesBetween = (from: string, until: string | Date): number =>
  Math.max(0, Math.floor((new Date(until).getTime() - Date.parse(from)) / MINUTE_MS));

const plural = (count: number, one: string): string => `${count} ${one}${count === 1 ? "" : "s"}`;

/** How long it took: "22 min", "3 h 10 min", "2 days". */
export function tookWords(from: string, until: string): string {
  const minutes = minutesBetween(from, until);
  if (minutes < 1) return "1 min";
  if (minutes >= 2 * DAY) return plural(Math.floor(minutes / DAY), "day");
  return lastingWords(minutes);
}

/** For how long one has been open: "4 minutes", "3 hours", "2 days". */
export function openForWords({ reportedAt }: Pick<Incident, "reportedAt">, now: Date): string {
  const minutes = minutesBetween(reportedAt, now);
  if (minutes < 1) return "Just now";
  if (minutes < HOUR) return plural(minutes, "minute");
  if (minutes < 2 * DAY) return plural(Math.floor(minutes / HOUR), "hour");
  return plural(Math.floor(minutes / DAY), "day");
}

/** How many are open, after the wedding’s name: "two open incidents". */
export function openCount(count: number): string {
  if (count === 0) return "nothing is open";
  return `${countWord(count)} open incident${count === 1 ? "" : "s"}`;
}

/** Whether somebody sees to each; undefined while nothing is open. */
export function openLine(open: readonly Pick<Incident, "holder">[]): string | undefined {
  if (open.length === 0) return undefined;
  const nobodys = open.filter(({ holder }) => holder === null).length;
  if (open.length === 1) return nobodys === 1 ? "Nobody has it yet" : "Somebody sees to it";
  if (nobodys === 0) return "Somebody sees to each of them";
  return `Nobody has ${countWord(nobodys)} of them yet`;
}

/** What to call somebody: without what stands after a comma, such as where they are from. */
export const shortName = (name: string): string => name.split(",")[0]?.trim() || name;

/** The time alone on the day itself, with its day on any other. */
export const momentOn = (iso: string, now: Date): string =>
  indiaDay(new Date(iso)) === indiaDay(now) ? indiaClock(iso) : dueMoment(iso, now);

/** Under the name of one: "Ritu Replies reported it at 20:18. High, can’t wait." */
export function reportedWords(
  { severity, reportedAt, reportedBy }: Pick<Incident, "severity" | "reportedAt" | "reportedBy">,
  now: Date,
): string {
  const isToday = indiaDay(new Date(reportedAt)) === indiaDay(now);
  const when = `${isToday ? "at" : "on"} ${momentOn(reportedAt, now)}`;
  return `${reportedBy.name} reported it ${when}. ${badWords({ severity })}.`;
}

/** Where it is: the function and its venue; null for one at none. */
export function placeWords(
  { functionId }: Pick<Incident, "functionId">,
  functions: readonly DayFunction[],
): string | null {
  const fn = functions.find(({ id }) => id === functionId);
  return fn ? [fn.name, fn.venue].filter(Boolean).join(", ") : null;
}

const STANDING: Partial<Readonly<Record<Incident["status"], string>>> = {
  in_progress: "On it now",
  escalated: "Went up to the Super Admins",
};

/** Where one is and who has it, a line each. That the family reads of it is a switch for whoever may change it. */
export function incidentFacts(
  incident: Incident,
  functions: readonly DayFunction[],
  now: Date,
  hasSwitch = false,
): FactListItem[] {
  const { holder, nextCheckAt, goesUpAt, status, isShownToFamily } = incident;
  const isUp = goesUpAt !== null && Date.parse(goesUpAt) <= now.getTime();
  const up = goesUpAt
    ? `Goes up to the Super Admins ${isUp ? "now" : `at ${momentOn(goesUpAt, now)}`}`
    : undefined;
  const place = placeWords(incident, functions);
  return [
    ...(place ? [{ key: "where", label: "Where", title: place }] : []),
    {
      key: "with",
      label: "With",
      title: holder?.name ?? "Nobody yet",
      detail: STANDING[status] ?? up,
    },
    ...(nextCheckAt
      ? [{ key: "next", label: "Look again", title: momentOn(nextCheckAt, now) }]
      : []),
    ...(isShownToFamily && !hasSwitch
      ? [{ key: "family", label: "Family", title: "They read of it, and whether it is fixed" }]
      : []),
  ];
}

/** What somebody wrote and who they are: "Zoya: I checked", or the one of the two there is. */
const saidBy = ({ by, text }: IncidentLine): string | undefined =>
  by && text ? `${by}: ${text}` : (text ?? by ?? undefined);

const LINES: Readonly<
  Record<IncidentLine["kind"], (line: IncidentLine) => Pick<FactListItem, "title" | "detail">>
> = {
  reported: (line) => ({ title: `Reported by ${line.by ?? "somebody"}` }),
  given: (line) => ({
    title: `${line.to ?? "Somebody"} has it`,
    detail: line.by ? `Given by ${line.by}` : undefined,
  }),
  started: (line) => ({ title: "Being seen to", detail: saidBy(line) }),
  went_up: (line) => ({
    title: "Went up to the Super Admins",
    detail: line.by ? saidBy(line) : "Nobody had it in time",
  }),
  note: (line) => ({ title: line.text ?? "", detail: line.by ?? undefined }),
  fixed: (line) => ({ title: "Fixed", detail: saidBy(line) }),
  closed: (line) => ({ title: "Closed", detail: saidBy(line) }),
  reopened: (line) => ({ title: "It is back", detail: saidBy(line) }),
};

/** Everything said and done about one, the first line first. */
export const lineFacts = ({ lines }: Pick<Incident, "lines">, now: Date): readonly FactListItem[] =>
  lines.map((line) => ({
    key: line.id,
    label: momentOn(line.at, now),
    ...LINES[line.kind](line),
  }));

/** The same as steps, each at its time: "Zoya: moving it to the second power line" (AProblems). */
export const stepsOf = (
  { lines }: Pick<Incident, "lines">,
  now: Date,
): readonly NumberedListItem[] =>
  lines.map((line) => {
    const { title, detail } = LINES[line.kind](line);
    const said = line.kind === "note" ? saidBy(line) : [title, detail].filter(Boolean).join(". ");
    return { key: line.id, title: momentOn(line.at, now), detail: said };
  });

/** Who put it right, and in how long. */
export function fixedWords({ holder, fixedBy, fixedAt, reportedAt }: Incident) {
  return {
    who: holder?.name ?? fixedBy ?? "Somebody",
    how: fixedAt ? `Fixed in ${tookWords(reportedAt, fixedAt)}` : "Fixed",
  };
}
