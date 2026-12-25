import { compareMenus, type ComparedMenu, type MenuCourses } from "@ampm/core";

/* A version of a menu beside the one before it, as the team and the family read it (App-Menu, D-379, D-380). */

/** A version as its page shows it: dish by dish, beside the version before it. */
export interface ComparedVersion extends ComparedMenu {
  /** The number of the version it is read against; null for the first, which changes nothing. */
  readonly since: number | null;
}

interface Numbered {
  readonly versionNumber: number;
  readonly courses: MenuCourses;
}

/**
 * A version's dishes, each new or changed one marked; the first version of a menu marks none. `versions` are the ones
 * its reader has, the newest first: a family reads each against the one it was shown before.
 */
export function comparedVersion(
  versions: readonly Numbered[],
  { versionNumber, courses }: Numbered,
): ComparedVersion {
  const before = versions.find((each) => each.versionNumber < versionNumber);
  const compared = compareMenus(before?.courses ?? courses, courses);
  return { ...compared, since: before?.versionNumber ?? null };
}

/** "No longer on it: Cut fruit."; null when every dish of the version before is still there. */
export const goneLine = ({ gone }: Pick<ComparedVersion, "gone">): string | null =>
  gone.length > 0 ? `No longer on it: ${gone.map(({ name }) => name).join(", ")}.` : null;
