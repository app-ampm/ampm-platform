import type { Href } from "expo-router";

import { isAudienceRoute } from "./chrome-audience";
import { STAFF_HOME } from "./staff-routes";

/** Where sign-in goes on to by itself. */
const HOMES: readonly string[] = [STAFF_HOME, "/portal"];

/**
 * A page of the team's or of the portal's to go back to after signing in, or null for anything else: an address is
 * typed or sent by anybody, so none that leaves AMPM is followed.
 *
 * @example
 * returnAddress("/portal/requests/018f?tab=hotels"); // the same
 * returnAddress("//elsewhere.example"); // null
 */
export function returnAddress(address: unknown): Href | null {
  if (typeof address !== "string" || !/^\/[^/\\]/.test(address)) return null;
  const path = address.split(/[?#]/)[0] ?? "";
  return isAudienceRoute(path) && !HOMES.includes(path) ? (address as Href) : null;
}

/** The address of the page in front, with its query, for what is no component. */
let inFront = "/";

/** Notes the page in front (`PageInFront`). */
export function noteAddress(address: string): void {
  inFront = address;
}

/** Sign-in, to go on to the page now in front once it is done (D-466). */
export function signInAndReturn(): Href {
  const to = returnAddress(inFront);
  return to === null ? "/sign-in" : { pathname: "/sign-in", params: { to: String(to) } };
}
