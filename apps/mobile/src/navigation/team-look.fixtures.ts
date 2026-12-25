import { GUESTS_FEATURE, TEAM_LOOK_FEATURE, WEDDINGS_FEATURE, type MeResponse } from "@ampm/core";

import { ADMIN } from "./app-chrome.fixtures";
import type { RecordedRole } from "./staff-menu-record.fixtures";
import type { WindowClass } from "./use-window-class";

/* Who has the team's new menu, and the windows it is drawn in, for its tests. Synthetic people only; never bundled. */

/** The windows the plan names (docs/planning/team-dashboard-plan.md §3), by the width each starts at. */
export const WINDOWS = {
  phone: { isWide: false, isDesktop: false, isRailExpanded: false, hasPageList: false },
  tablet: { isWide: true, isDesktop: false, isRailExpanded: false, hasPageList: false },
  laptop: { isWide: true, isDesktop: true, isRailExpanded: false, hasPageList: false },
  /** 1200 to 1279, where the old menu shows its names already. */
  wideLaptop: { isWide: true, isDesktop: true, isRailExpanded: true, hasPageList: false },
  desktop: { isWide: true, isDesktop: true, isRailExpanded: true, hasPageList: true },
} as const satisfies Readonly<Record<string, WindowClass>>;

/** Someone of these roles with the new menu switched on, and weddings too unless they are off; guests when asked. */
export function withTeamLook(
  { roles, customCapabilities = [] }: Pick<RecordedRole, "roles" | "customCapabilities">,
  {
    hasWeddings = true,
    hasGuests = false,
  }: { readonly hasWeddings?: boolean; readonly hasGuests?: boolean } = {},
): MeResponse {
  return {
    ...ADMIN,
    roles: [...roles],
    customCapabilities: [...customCapabilities],
    features: [
      ...(hasWeddings ? [WEDDINGS_FEATURE] : []),
      ...(hasGuests ? [GUESTS_FEATURE] : []),
      TEAM_LOOK_FEATURE,
    ],
  };
}
