import { formatNearDay, type DesignCategory, type DesignListItem } from "@ampm/core";
import type { SelectOption } from "@ampm/ui";

import { categoryName } from "@/features/designs/design-look";
import {
  PUT_AWAY,
  TEAM_ONLY,
  versionChip,
  versionName,
  type Chip,
  type TeamVersion,
} from "@/features/shown-versions/version.format";
import type { RecordNoun } from "@/features/shown-versions/version-moves";

/* What the team reads about a wedding's designs (TW-40, D-336). No fetching. */

/** What the sheets that ask before a move call it. */
export const DESIGN_NOUN: RecordNoun = { name: "design", parts: "its pictures and its notes" };

const CATEGORIES: readonly DesignCategory[] = [
  "render",
  "moodboard",
  "concept",
  "invitation",
  "save_the_date",
  "stationery",
  "signage",
  "other",
];

/** What a design can be of, in the order they are asked for most. */
export const CATEGORY_OPTIONS: readonly SelectOption<DesignCategory>[] = CATEGORIES.map(
  (value) => ({ value, label: categoryName(value) }),
);

type Placed = Pick<DesignListItem, "status" | "current">;

/** Where a design stands, as the end of its line says it: what its current version says, unless it is put away. */
export function designChip({ status, current }: Placed, now: Date): Chip {
  if (status === "archived") return PUT_AWAY;
  return current ? versionChip(current, now) : TEAM_ONLY;
}

/** The day they were shown it: "Shared 6 November." */
export const sharedOn = ({ shared }: Pick<TeamVersion, "shared">, now: Date): string =>
  shared ? `Shared ${formatNearDay(shared.at, now)}.` : "The family has it.";

/** The day they have to answer by, a day somebody picked: "13 November"; null while there is none. */
const answerDay = ({ answerBy }: Pick<TeamVersion, "answerBy">, now: Date): string | null =>
  answerBy ? formatNearDay(answerBy, now, { day: "written" }) : null;

/**
 * Where one version stands with the family, for the line under a design's name.
 *
 * @example
 * versionStands(version, now); // "With the family until 13 November"
 */
export function versionStands(version: TeamVersion, now: Date): string {
  const { status, versionNumber, answer } = version;
  const until = answerDay(version, now);
  const who = answer?.by.name ?? "The family";
  const on = answer ? ` on ${formatNearDay(answer.at, now)}` : "";
  switch (status) {
    case "draft":
      return `Only the team sees version ${versionNumber}`;
    case "shared":
      return until ? `With the family until ${until}` : "With the family";
    case "revision_requested":
      return `${who} asked for changes${on}`;
    case "approved":
      return `${who} said yes${on}`;
    case "rejected":
      return `${who} said no${on}`;
    case "superseded":
      return answer
        ? `${who} answered${on}, and a newer version took its place`
        : "A newer version took its place before they answered";
    case "withdrawn":
      return "Taken back, so the family doesn’t see it any more";
  }
}

/** The line under a design's name on its own page. */
export function designStands(
  { status }: Pick<DesignListItem, "status">,
  version: TeamVersion | null,
  now: Date,
): string {
  if (status === "archived") return "Put away";
  return version ? versionStands(version, now) : "Not started yet";
}

const STATE: Readonly<Record<TeamVersion["status"], string>> = {
  draft: "a draft",
  shared: "with the family",
  revision_requested: "changes asked",
  approved: "approved",
  rejected: "turned down",
  superseded: "replaced",
  withdrawn: "taken back",
};

/** One version among the others: "Version 3, with the family". */
export const versionWithState = ({
  versionNumber,
  status,
}: Pick<TeamVersion, "versionNumber" | "status">): string =>
  `Version ${versionNumber}, ${STATE[status]}`;

/**
 * The line of words on a design's panel: what waits for the family, what they said, or what it shows.
 *
 * @example
 * designLine(design, now); // "Marigold garlands, low seating."
 */
export function designLine(design: DesignListItem, now: Date): string {
  const { current, owner, brief } = design;
  if (!current) return brief ?? `${owner.name} hasn’t started it yet.`;
  const { status, summary, answer } = current;
  const until = answerDay(current, now);
  if (status === "shared")
    return until ? `${sharedOn(current, now)} They have until ${until}.` : sharedOn(current, now);
  if (status === "draft") return summary ?? `${owner.name} is working on it.`;
  if (status === "approved" && summary) return summary;
  return answer?.comment ? `“${answer.comment}”` : `${versionStands(current, now)}.`;
}

/** What the family wrote that nobody has answered: "2 comments to answer"; null while there is none. */
export function unansweredWords({
  unansweredCount,
}: Pick<DesignListItem, "unansweredCount">): string | null {
  if (unansweredCount === 0) return null;
  return unansweredCount === 1 ? "One comment to answer" : `${unansweredCount} comments to answer`;
}

/** How many notes the team left on it; null while there are none. */
export function notesWords({ current }: Pick<DesignListItem, "current">): string | null {
  const count = current?.noteCount ?? 0;
  if (count === 0) return null;
  return count === 1 ? "One note from the team" : `${count} notes from the team`;
}

/** A panel as a screen reader says it, once. */
export function designSpoken(design: DesignListItem, now: Date): string {
  const standing = [designChip(design, now).label, unansweredWords(design)];
  return [design.title, versionName(design), ...standing, designLine(design, now)]
    .filter(Boolean)
    .join(", ");
}

/** How many, and how many wait for the family: "5 designs, 2 with the family". */
export function designsStanding(designs: readonly Pick<DesignListItem, "status">[]): string {
  const inUse = designs.filter(({ status }) => status !== "archived").length;
  const waiting = designs.filter(({ status }) => status === "review").length;
  const all = `${inUse} ${inUse === 1 ? "design" : "designs"}`;
  return waiting > 0 ? `${all}, ${waiting} with the family` : all;
}

/** What waits for AMPM before the rest, then what waits for the family, each in the order it came. */
export function waitingFirst<D extends Pick<DesignListItem, "status" | "unansweredCount">>(
  designs: readonly D[],
): readonly D[] {
  const rank = ({ status, unansweredCount }: D): number => {
    if (unansweredCount > 0) return 0;
    return status === "review" ? 1 : 2;
  };
  return [...designs].sort((one, other) => rank(one) - rank(other));
}
