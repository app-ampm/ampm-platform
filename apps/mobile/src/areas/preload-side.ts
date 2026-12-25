import type { Audience } from "@/navigation/routes";

import type { SectionAhead } from "./address-sections";
import { preloadAllOfClient, preloadClient } from "./client.web";
import { preloadClientMenus, preloadTeamMenus } from "./menus.web";
import { preloadAccount } from "./shared.web";
import { preloadAllOfTeam, preloadTeam } from "./team.web";

const preloadMenus = (side: Audience): Promise<void> =>
  side === "staff" ? preloadTeamMenus() : preloadClientMenus();

/** One section and the menus round it. */
export function preloadSection(ahead: SectionAhead): void {
  void preloadMenus(ahead.side);
  if (ahead.side === "staff") void preloadTeam(ahead.section);
  else void preloadClient(ahead.section);
}

/** What a side opens with: its home and the menus. */
export function preloadSide(side: Audience): void {
  preloadSection({ side, section: "home" });
}

/** Everything else a person of that side can open, one file after the other. */
export function preloadRest(side: Audience): void {
  const all = side === "staff" ? preloadAllOfTeam : preloadAllOfClient;
  void all().then(preloadAccount);
}
