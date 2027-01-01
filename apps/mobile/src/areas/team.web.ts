import { splitSide, type ScreensOf } from "./split-side";
import type * as screens from "./team-screens";
import { TEAM_SECTIONS, type TeamSection } from "./team-sections";

/** The team's screens, which a client's browser never fetches. */
export const {
  screen: teamScreen,
  preload: preloadTeam,
  preloadAll: preloadAllOfTeam,
} = splitSide<ScreensOf<typeof screens>, TeamSection>(TEAM_SECTIONS, {
  home: () => import("./team/base"),
  today: () => import("./team/today"),
  clients: () => import("./team/clients"),
  hotels: () => import("./team/hotels"),
  weddings: () => import("./team/weddings"),
  vendors: () => import("./team/vendors"),
  guests: () => import("./team/guests"),
  office: () => import("./team/office"),
});
