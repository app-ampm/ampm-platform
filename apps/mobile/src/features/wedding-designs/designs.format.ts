import {
  formatShortDay,
  type DesignCategory,
  type DesignDetail,
  type DesignListItem,
  type DesignVersion,
} from "@ampm/core";
import type { SceneName, SelectOption, StatusChipProps } from "@ampm/ui";

import { functionLook } from "@/features/wedding-functions/function-look";

/* What the team reads about a wedding's designs (TW-40, D-336). No fetching. */

type Chip = Pick<StatusChipProps, "label" | "tone" | "icon">;

const CATEGORY: Readonly<Record<DesignCategory, string>> = {
  render: "Décor drawing",
  moodboard: "Mood board",
  concept: "Idea",
  invitation: "Invitation",
  save_the_date: "Save the date",
  stationery: "Stationery",
  signage: "Signs",
  other: "Something else",
};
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
  (value) => ({ value, label: CATEGORY[value] }),
);

/** What a design is of, in a word or two. */
export const categoryName = (category: DesignCategory): string => CATEGORY[category];

/** What a design is of, and for: "Décor drawing, for the Sangeet". */
export const whatItIs = ({
  category,
  function: fn,
}: Pick<DesignListItem, "category" | "function">): string =>
  `${CATEGORY[category]}, for ${fn ? fn.name : "the whole wedding"}`;

/** The printed ones are drawn as cards and envelopes, whatever they are for. */
const ON_PAPER: readonly DesignCategory[] = ["invitation", "save_the_date", "stationery"];

/**
 * The drawing that stands for a design until it has a picture: its function's, or what it is printed as.
 *
 * @example
 * designScene({ category: "render", function: sangeet }); // "sangeet"
 */
export function designScene({
  category,
  function: fn,
}: Pick<DesignListItem, "category" | "function">): SceneName {
  if (ON_PAPER.includes(category)) return "invite";
  return fn ? functionLook({ key: fn.typeKey }).scene : "wedding";
}

/** Only the team can look at it. */
const TEAM_ONLY: Chip = { label: "Only the team sees it", tone: "info", icon: "eye-off" };

/** A version as far as the words about where it stands go. */
type Standing = Pick<
  DesignVersion,
  "status" | "versionNumber" | "summary" | "shared" | "answerBy" | "answer"
>;

/** Where one version stands, as its chip reads. */
export function versionChip({ status, answer }: Standing, now: Date): Chip {
  switch (status) {
    case "draft":
      return TEAM_ONLY;
    case "shared":
      return { label: "With the family", tone: "warning" };
    case "revision_requested":
      return { label: "Changes asked", tone: "warning", icon: "edit" };
    case "approved":
      return {
        label: answer ? `Approved ${formatShortDay(answer.at, now)}` : "Approved",
        tone: "success",
      };
    case "rejected":
      return { label: "Turned down", tone: "neutral" };
    case "superseded":
      return { label: "Replaced", tone: "neutral" };
    case "withdrawn":
      return { label: "Taken back", tone: "neutral" };
  }
}

type Placed = Pick<DesignListItem, "status" | "current">;

/** Where a design stands, as its card's chip reads: what its current version says, unless it is put away. */
export function designChip({ status, current }: Placed, now: Date): Chip {
  if (status === "archived") return { label: "Put away", tone: "neutral" };
  return current ? versionChip(current, now) : TEAM_ONLY;
}

/** "Shared 6 Nov. They have until 13 Nov." */
function sharedWords({ shared, answerBy }: Standing, now: Date): string {
  const on = shared ? `Shared ${formatShortDay(shared.at, now)}.` : "The family has it.";
  return answerBy
    ? `${on} They have until ${formatShortDay(answerBy, now, { day: "written" })}.`
    : on;
}

/**
 * Where a version stands with the family, in a sentence.
 *
 * @example
 * versionStanding(version, now); // "Rhea Sharma asked for changes on 19 Dec."
 */
export function versionStanding(version: Standing, now: Date): string {
  const { status, answer } = version;
  const who = answer?.by.name ?? "The family";
  const on = answer ? ` on ${formatShortDay(answer.at, now)}` : "";
  switch (status) {
    case "draft":
      return "Only the team sees this. Share it once it’s right.";
    case "shared":
      return sharedWords(version, now);
    case "revision_requested":
      return `${who} asked for changes${on}.`;
    case "approved":
      return `${who} said yes${on}.`;
    case "rejected":
      return `${who} said no${on}.`;
    case "superseded":
      return answer
        ? `${who} answered${on}, and a newer version took its place.`
        : "A newer version took its place before they answered.";
    case "withdrawn":
      return "Taken back. The family doesn’t see it any more.";
  }
}

const SEEN: readonly DesignVersion["status"][] = [
  "shared",
  "revision_requested",
  "approved",
  "rejected",
];

/** Why a version the family has seen takes no change (AC-09.1); null for one it says nothing about. */
export const fixedNote = ({ status, versionNumber }: Standing): string | null =>
  SEEN.includes(status) ? `Version ${versionNumber} can’t change now that they’ve seen it.` : null;

/**
 * The line of words on a design's card: what waits for the family, what they said, or what it shows.
 *
 * @example
 * designLine(design, now); // "Marigold garlands, low seating."
 */
export function designLine(design: DesignListItem, now: Date): string {
  const { current, owner, brief } = design;
  if (!current) return brief ?? `${owner.name} hasn’t started it yet.`;
  const { status, summary, answer } = current;
  if (status === "shared") return sharedWords(current, now);
  if (status === "draft") return summary ?? `${owner.name} is working on it.`;
  if (status === "approved") return summary ?? versionStanding(current, now);
  return answer?.comment ? `“${answer.comment}”` : versionStanding(current, now);
}

/** "Version 2", or that there is none. */
export const versionName = ({ current }: Pick<DesignListItem, "current">): string =>
  current ? `Version ${current.versionNumber}` : "Not started";

/** A card as a screen reader says it, once. */
export const designSpoken = (design: DesignListItem, now: Date): string =>
  [design.title, versionName(design), designChip(design, now).label, designLine(design, now)].join(
    ", ",
  );

/** How many, and how many wait for the family: "5 designs, 2 with the family". */
export function designsStanding(designs: readonly Pick<DesignListItem, "status">[]): string {
  const inUse = designs.filter(({ status }) => status !== "archived").length;
  const waiting = designs.filter(({ status }) => status === "review").length;
  const all = `${inUse} ${inUse === 1 ? "design" : "designs"}`;
  return waiting > 0 ? `${all}, ${waiting} with the family` : all;
}

/** The number the next version takes. */
export const nextVersionNumber = ({ versions }: Pick<DesignDetail, "versions">): number =>
  Math.max(0, ...versions.map(({ versionNumber }) => versionNumber)) + 1;

/** The version being worked on, when there is one. */
export const draftOf = ({ versions }: Pick<DesignDetail, "versions">): DesignVersion | undefined =>
  versions.find(({ status }) => status === "draft");

/** The family was shown some version of it, so it is put away rather than deleted. */
export const wasShown = ({ versions }: Pick<DesignDetail, "versions">): boolean =>
  versions.some(({ status }) => status !== "draft");
