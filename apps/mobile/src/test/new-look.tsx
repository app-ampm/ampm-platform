import type { ReactNode } from "react";

import type { MeResponse } from "@ampm/core";

import { WINDOWS } from "../navigation/team-look.fixtures";
import { IsListedContext, TeamLookContext, type TeamLook } from "../navigation/team-look";

export interface InNewLookProps {
  readonly me: MeResponse;
  readonly window?: keyof typeof WINDOWS | undefined;
  /** Whether the menu lists the page. */
  readonly isListed?: boolean | undefined;
  readonly children: ReactNode;
}

/**
 * A page inside the team's new look, without its menu, for the tests of one page. The page's own width comes from the
 * window the test mocks; `window` is what the menu around it would be drawn in.
 *
 *   await renderWithApi(<InNewLook me={me}><LeadsScreen /></InNewLook>, fetch);
 */
export function InNewLook({ me, window = "desktop", isListed = true, children }: InNewLookProps) {
  const look: TeamLook = {
    me,
    window: WINDOWS[window],
    isListHidden: false,
    setListHidden: () => undefined,
    menuAt: () => null,
  };
  return (
    <TeamLookContext value={look}>
      <IsListedContext value={isListed}>{children}</IsListedContext>
    </TeamLookContext>
  );
}
