import { createContext, use } from "react";

import { isFeatureOn } from "@ampm/api-client";
import { TEAM_LOOK_FEATURE, type MeResponse } from "@ampm/core";

import type { MenuWindow, TeamMenu } from "./team-menu";

/*
 * Who has the team's new menu, for every page of the app. What is in it needs the table of who may do what, which a
 * browser fetches with the team's pages only (`team-menu.ts`, D-351).
 */

/** Whether this person has the team's new menu: `/me` says so to the staff it is switched on for. */
export function hasTeamLook(
  me: (Pick<MeResponse, "principal"> & Partial<Pick<MeResponse, "features">>) | undefined,
): boolean {
  return me?.principal.type === "staff" && isFeatureOn(me, TEAM_LOOK_FEATURE);
}

/** What the team's new menu is drawn from; there is none for anyone who has the old one. */
export interface TeamLook extends MenuWindow {
  readonly me: MeResponse;
  readonly setListHidden: (isHidden: boolean) => void;
  /** The menu on a path; null while a browser still fetches it. */
  readonly menuAt: (pathname: string) => TeamMenu | null;
}

/** The new menu around the screens; null with the old one, on the portal and signed out. */
export const TeamLookContext = createContext<TeamLook | null>(null);

/** Whether the new menu lists the page it is around; null with the old menu. */
export const IsListedContext = createContext<boolean | null>(null);

/**
 * Whether the menu itself lists the page this is called from, so it needs no way back to the pages beside it.
 * `withOldMenu` is the answer for whoever has the old menu, which depends on the window alone.
 *
 *   const isListed = useIsListed(isRailExpanded);
 *   <ScreenHeader title="Destinations" onBack={isListed ? undefined : back} />
 */
export function useIsListed(withOldMenu: boolean): boolean {
  return use(IsListedContext) ?? withOldMenu;
}
