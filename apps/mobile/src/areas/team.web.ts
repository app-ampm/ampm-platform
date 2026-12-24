import { splitArea } from "./split-area";

/** The team's screens, which a client's browser never fetches. */
export const { screen: teamScreen, preload: preloadTeam } = splitArea(
  () => import("./team-screens"),
);
