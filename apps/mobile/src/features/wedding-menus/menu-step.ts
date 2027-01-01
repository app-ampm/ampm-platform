import type { MenuDetail, MenuVersion } from "@ampm/core";

import type { VersionMove } from "@/features/shown-versions/version-moves";
import { draftOf, needsAnother, nextVersionNumber } from "@/features/shown-versions/version.format";

import type { MenuRights } from "./use-menu-permissions";

/** What a button on a menu's page opens over it. */
export type MenuAsking = VersionMove | "edit" | "start" | "line" | "share";

/** The one thing to do next about the version that is looked at: show it to the family, or make another. */
export type MenuStep = "share" | "start";

export interface MenuStepGiven {
  readonly menu: Pick<MenuDetail, "versions">;
  /** The one that is looked at; null while nobody has written one. */
  readonly version: Pick<MenuVersion, "id" | "status" | "courses"> | null;
  readonly rights: Pick<MenuRights, "canStart" | "canShare">;
}

/** Whether another version may be started; not while one is in the making, which is looked at instead. */
export const canStartAnother = ({ menu, rights }: Pick<MenuStepGiven, "menu" | "rights">) =>
  rights.canStart && !draftOf(menu);

/**
 * What waits for the reader, for the page's ivory card; null while nothing does. A draft without a dish wants one
 * first, and says so where its dishes go.
 *
 * @example
 * menuStep({ menu, version, rights }); // "share"
 */
export function menuStep({ menu, version, rights }: MenuStepGiven): MenuStep | null {
  if (!version) return null;
  if (version.status === "draft") {
    return rights.canShare && version.courses.length > 0 ? "share" : null;
  }
  // One of those before it was answered long ago.
  const isNewest = menu.versions[0]?.id === version.id;
  return isNewest && needsAnother(version) && canStartAnother({ menu, rights }) ? "start" : null;
}

/** "Start version 3" */
export const startLabel = (menu: Pick<MenuDetail, "versions">): string =>
  `Start version ${nextVersionNumber(menu)}`;
