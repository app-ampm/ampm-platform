import type { DesignDetail, DesignVersion } from "@ampm/core";
import { lastSeenVersionOf } from "@ampm/policy";

import type { VersionMove } from "@/features/shown-versions/version-moves";
import { draftOf, needsAnother, nextVersionNumber } from "@/features/shown-versions/version.format";

import type { DesignRights } from "./use-design-permissions";

/** What a button on a design's page opens over it. */
export type DesignAsking = VersionMove | "edit" | "start" | "words" | "share";

/** Whether AMPM can still write about this version: the newest the family was shown, on a design in use. */
export const isTalkedAbout = (
  { versions }: Pick<DesignDetail, "versions">,
  { id }: Pick<DesignVersion, "id">,
): boolean => lastSeenVersionOf(versions)?.id === id;

export type NextStep = "answer" | "start" | "share";

export interface NextStepGiven {
  readonly design: Pick<DesignDetail, "versions">;
  /** The one that is looked at; null while nobody has started it. */
  readonly version: Pick<DesignVersion, "status" | "pictures"> | null;
  readonly rights: Pick<DesignRights, "canStart" | "canShare">;
  /** Whether a comment of the family's waits for AMPM. */
  readonly isAsked: boolean;
}

/** Whether another version may be started; not while one is in the making, which is looked at instead. */
export const canStartAnother = ({ design, rights }: NextStepGiven): boolean =>
  rights.canStart && !draftOf(design);

/**
 * The one thing to do next about the version that is looked at, for the page's ivory card: share a draft, make another
 * where the family asked for one, or answer what they wrote. Null while nothing waits for the reader; a draft without a
 * picture wants one first, and says so where its pictures are.
 *
 * @example
 * nextStep({ design, version, rights, isAsked: true }); // "answer"
 */
export function nextStep(given: NextStepGiven): NextStep | null {
  const { version, rights, isAsked } = given;
  if (version?.status === "draft") {
    return rights.canShare && version.pictures.length > 0 ? "share" : null;
  }
  // Another version is the next step where they asked for one; until then, their question is.
  if (needsAnother(version) && canStartAnother(given)) return "start";
  return isAsked ? "answer" : null;
}

/** "Start version 4" */
export const startLabel = (design: Pick<DesignDetail, "versions">): string =>
  `Start version ${nextVersionNumber(design)}`;
