import type { TeamVersion } from "./version.format";

/** What is asked before it is done: take a version back, take a draft off, put its record away, or delete that. */
export type VersionMove = "take-back" | "delete-version" | "put-away" | "delete";

export const VERSION_MOVES: readonly VersionMove[] = [
  "take-back",
  "delete-version",
  "put-away",
  "delete",
];
export const isVersionMove = (asking: string | null): asking is VersionMove =>
  VERSION_MOVES.some((move) => move === asking);

export interface VersionMoveWords {
  readonly title: string;
  readonly description: string;
  readonly confirm: string;
  /** The toast once it is done. */
  readonly done: string;
  readonly isDestructive: boolean;
}

/** What the versions are of, and what it is called in a sentence. */
export interface MovedRecord {
  readonly title: string;
  readonly versions: readonly Pick<TeamVersion, "status" | "versionNumber">[];
  readonly isShownToFamily: boolean;
}
export interface RecordNoun {
  /** "design" */
  readonly name: string;
  /** What goes with it when it is deleted: "its pictures and its notes". */
  readonly parts: string;
}

interface About {
  readonly record: MovedRecord;
  readonly noun: RecordNoun;
  /** The one that is looked at; null for a record with none. */
  readonly version: Pick<TeamVersion, "versionNumber"> | null;
}

/** What the family is left with once it is put away. */
function putAwayWords({ record: { versions, isShownToFamily }, noun }: About): string {
  const waiting = versions.find(({ status }) => status === "shared");
  if (waiting) {
    return `The family is deciding on version ${waiting.versionNumber}. They aren’t asked any more, and see nothing of this ${noun.name}. You can bring it back.`;
  }
  return isShownToFamily
    ? "The family doesn’t see it any more. You can bring it back, and then they do."
    : "It leaves the list. You can bring it back.";
}

/**
 * What is asked before each move, and said after it.
 *
 * @example
 * versionMoveWords("take-back", { record: design, noun: DESIGN_NOUN, version }).title; // "Take version 2 back?"
 */
export function versionMoveWords(move: VersionMove, about: About): VersionMoveWords {
  const { record, noun, version } = about;
  const { title } = record;
  const which = `version ${version?.versionNumber ?? 1}`;
  switch (move) {
    case "take-back":
      return {
        title: `Take ${which} back?`,
        description:
          "The family isn’t asked about it any more, and doesn’t see it. You can add another version and share that.",
        confirm: "Take it back",
        done: `${title} is taken back`,
        isDestructive: false,
      };
    case "delete-version":
      return {
        title: `Delete ${which}?`,
        description: `It goes with ${noun.parts}. The family never saw it.`,
        confirm: `Delete ${which}`,
        done: `${title} has no draft now`,
        isDestructive: true,
      };
    case "put-away":
      return {
        title: `Put ${title} away?`,
        description: putAwayWords(about),
        confirm: "Put it away",
        done: `${title} is put away`,
        isDestructive: false,
      };
    case "delete":
      return {
        title: `Delete ${title}?`,
        description: `For one added by mistake: it goes with ${noun.parts}. The family never saw it.`,
        confirm: `Delete the ${noun.name}`,
        done: `${title} is off this wedding`,
        isDestructive: true,
      };
  }
}
