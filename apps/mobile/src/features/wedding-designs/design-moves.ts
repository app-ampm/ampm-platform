import type { DesignDetail, DesignVersion } from "@ampm/core";

/** What is asked before it is done: take a version back, take a draft off, put the design away, or delete it. */
export type DesignMove = "take-back" | "delete-version" | "put-away" | "delete";

export interface DesignMoveWords {
  readonly title: string;
  readonly description: string;
  readonly confirm: string;
  /** The toast once it is done. */
  readonly done: string;
  readonly isDestructive: boolean;
}

interface About {
  readonly design: Pick<DesignDetail, "title" | "versions" | "isShownToFamily">;
  /** The one that is looked at; null for a design with none. */
  readonly version: Pick<DesignVersion, "versionNumber"> | null;
}

/** What the family is left with once it is put away. */
function putAwayWords({ versions, isShownToFamily }: About["design"]): string {
  const waiting = versions.find(({ status }) => status === "shared");
  if (waiting) {
    return `The family is deciding on version ${waiting.versionNumber}. They aren’t asked any more, and see nothing of this design. You can bring it back.`;
  }
  return isShownToFamily
    ? "The family doesn’t see it any more. You can bring it back, and then they do."
    : "It leaves the list. You can bring it back.";
}

/**
 * What is asked before each move, and said after it.
 *
 * @example
 * designMoveWords("take-back", { design, version }).title; // "Take version 2 back?"
 */
export function designMoveWords(move: DesignMove, { design, version }: About): DesignMoveWords {
  const { title } = design;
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
        description: "It goes with its pictures and its notes. The family never saw it.",
        confirm: `Delete ${which}`,
        done: `${title} has no draft now`,
        isDestructive: true,
      };
    case "put-away":
      return {
        title: `Put ${title} away?`,
        description: putAwayWords(design),
        confirm: "Put it away",
        done: `${title} is put away`,
        isDestructive: false,
      };
    case "delete":
      return {
        title: `Delete ${title}?`,
        description:
          "For one added by mistake: it goes with its pictures and its notes. The family never saw it.",
        confirm: "Delete the design",
        done: `${title} is off this wedding`,
        isDestructive: true,
      };
  }
}
