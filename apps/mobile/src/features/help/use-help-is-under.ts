import { useMe } from "@ampm/api-client";

import { hasTeamLook } from "@/navigation/team-look";
import { useWindowClass } from "@/navigation/use-window-class";

/**
 * The part of the menu that holds Help, by the name it has in this window: a phone's last tab, or Settings.
 *
 *   `You find this again under Help, in ${useHelpIsUnder()}.`
 */
export function useHelpIsUnder(): "Settings" | "Menu" | "More" {
  const { isWide } = useWindowClass();
  const me = useMe({ enabled: false }).data;
  if (isWide) return "Settings";
  return hasTeamLook(me) ? "Menu" : "More";
}
