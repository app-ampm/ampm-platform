import * as screens from "./client-screens";

/**
 * A screen of the clients’, for its route file. The phone apps have every screen on the device, so it is the screen
 * itself; a browser fetches it with the others of its section, once (`client.web.ts`).
 *
 *   const HotelsScreen = clientScreen("HotelsScreen");
 */
export const clientScreen = <Name extends keyof typeof screens>(
  name: Name,
): (typeof screens)[Name] => screens[name];
