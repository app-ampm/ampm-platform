import { useMemo, useState } from "react";

import type { MeResponse } from "@ampm/core";

import { useTeamMenuAt } from "@/areas/menus";

import { hasTeamLook, type TeamLook } from "./team-look";
import { useWindowClass } from "./use-window-class";

/** The new menu's own state, for whoever it is switched on for. */
export function useTeamLook(me: MeResponse | undefined): TeamLook | null {
  const window = useWindowClass();
  const [isListHidden, setListHidden] = useState(false);
  const mine = me && hasTeamLook(me) ? me : null;
  const teamMenuAt = useTeamMenuAt(mine !== null);
  return useMemo(() => {
    if (!mine) return null;
    const menuAt = (pathname: string) =>
      teamMenuAt && teamMenuAt(mine, pathname, { window, isListHidden });
    return { me: mine, window, isListHidden, setListHidden, menuAt };
  }, [mine, window, isListHidden, teamMenuAt]);
}
