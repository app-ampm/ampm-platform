import { createContext, use, useMemo, useState } from "react";

import type { MeResponse } from "@ampm/core";

import { hasTeamLook } from "./staff-places";
import type { MenuWindow } from "./team-menu";
import { useWindowClass } from "./use-window-class";

/** What the team's new menu is drawn from; there is none for anyone who has the old one. */
export interface TeamLook extends MenuWindow {
  readonly me: MeResponse;
  readonly setListHidden: (isHidden: boolean) => void;
}

/** The new menu around the screens; null with the old one, on the portal and signed out. */
export const TeamLookContext = createContext<TeamLook | null>(null);

/** The new menu's own state, for whoever it is switched on for. */
export function useTeamLook(me: MeResponse | undefined): TeamLook | null {
  const window = useWindowClass();
  const [isListHidden, setListHidden] = useState(false);
  return useMemo(
    () => (me && hasTeamLook(me) ? { me, window, isListHidden, setListHidden } : null),
    [me, window, isListHidden],
  );
}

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
