import { formatNearDay, formatShortDay, type DesignVersion } from "@ampm/core";
import type { StatusChipProps } from "@ampm/ui";

/*
 * What the team reads about any version it shows a family: a design's (TW-40, D-336) or an invitation's (TW-41, D-338).
 * No fetching.
 */

export type Chip = Pick<StatusChipProps, "label" | "tone" | "icon">;

/** Only the team can look at it. */
export const TEAM_ONLY: Chip = { label: "Only the team sees it", tone: "info", icon: "eye-off" };
export const PUT_AWAY: Chip = { label: "Put away", tone: "neutral" };

/** A version as far as the words about where it stands go. */
export type TeamVersion = Pick<
  DesignVersion,
  "status" | "versionNumber" | "shared" | "answerBy" | "answer"
>;

/** Where one version stands, as its chip reads. */
export function versionChip({ status, answer }: TeamVersion, now: Date): Chip {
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

/** "Shared 6 November. They have until 13 November." */
export function sharedWords({ shared, answerBy }: TeamVersion, now: Date): string {
  const on = shared ? `Shared ${formatNearDay(shared.at, now)}.` : "The family has it.";
  return answerBy
    ? `${on} They have until ${formatNearDay(answerBy, now, { day: "written" })}.`
    : on;
}

/**
 * Where a version stands with the family, in a sentence.
 *
 * @example
 * versionStanding(version, now); // "Rhea Sharma asked for changes on 19 December."
 */
export function versionStanding(version: TeamVersion, now: Date): string {
  const { status, answer } = version;
  const who = answer?.by.name ?? "The family";
  const on = answer ? ` on ${formatNearDay(answer.at, now)}` : "";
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
export const fixedNote = ({ status, versionNumber }: TeamVersion): string | null =>
  SEEN.includes(status) ? `Version ${versionNumber} can’t change now that they’ve seen it.` : null;

/** "Version 2", or that there is none. */
export const versionName = ({
  current,
}: {
  readonly current: Pick<TeamVersion, "versionNumber"> | null;
}): string => (current ? `Version ${current.versionNumber}` : "Not started");

interface Versioned<V extends Pick<TeamVersion, "status" | "versionNumber">> {
  readonly versions: readonly V[];
}

/** The number the next version takes. */
export const nextVersionNumber = ({
  versions,
}: Versioned<Pick<TeamVersion, "status" | "versionNumber">>): number =>
  Math.max(0, ...versions.map(({ versionNumber }) => versionNumber)) + 1;

/** The version being worked on, when there is one. */
export const draftOf = <V extends Pick<TeamVersion, "status" | "versionNumber">>({
  versions,
}: Versioned<V>): V | undefined => versions.find(({ status }) => status === "draft");

/** The family was shown some version of it, so it is put away rather than deleted. */
export const wasShown = ({
  versions,
}: Versioned<Pick<TeamVersion, "status" | "versionNumber">>): boolean =>
  versions.some(({ status }) => status !== "draft");

/** Whether the family left it with AMPM to make another: they asked for changes, said no, or it was taken back. */
export const needsAnother = (version: Pick<TeamVersion, "status"> | null): boolean =>
  version === null || ["revision_requested", "rejected", "withdrawn"].includes(version.status);

/**
 * What becomes of the version before one that is about to be shared; null when there is none that stands.
 *
 * @example
 * whatItReplaces(versions); // "It takes the place of version 2, which they’re deciding on."
 */
export function whatItReplaces(
  versions: readonly Pick<TeamVersion, "status" | "versionNumber">[],
): string | null {
  const waiting = versions.find(({ status }) => status === "shared");
  if (waiting) {
    return `It takes the place of version ${waiting.versionNumber}, which they’re deciding on.`;
  }
  const agreed = versions.find(({ status }) => status === "approved");
  return agreed
    ? `Version ${agreed.versionNumber}, which they said yes to, stands until they say yes to this one.`
    : null;
}
