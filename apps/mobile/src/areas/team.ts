import * as screens from "./team-screens";

/**
 * A screen of the team's, for its route file. The phone apps have every screen on the device, so it is the screen
 * itself; a browser fetches the team's screens together, once (`team.web.ts`).
 *
 *   const LeadsListScreen = teamScreen("LeadsListScreen");
 */
export const teamScreen = <Name extends keyof typeof screens>(name: Name): (typeof screens)[Name] =>
  screens[name];
