import type { PrincipalType } from "@ampm/core";

import { CLIENT_AREAS } from "./client-areas";
import { audienceOf, isOnRoute, type Audience } from "./routes";
import { STAFF_HOME, STAFF_ROUTES } from "./staff-routes";

/** The workspace's routes (the areas and their detail screens), and the portal's. */
const AUDIENCE_ROUTES: Record<Audience, readonly string[]> = {
  staff: STAFF_ROUTES,
  client: CLIENT_AREAS.map((area) => area.href),
};

/**
 * Which navigation a wide window draws around this route for this principal: the staff rail on the
 * workspace's routes, the client top navigation on the portal's, nothing elsewhere (sign-in, the
 * gallery, the entry redirect) or on the other audience's routes. `/account` belongs to both.
 */
export function chromeAudience(pathname: string, principalType: PrincipalType): Audience | null {
  const audience = audienceOf(principalType);
  return AUDIENCE_ROUTES[audience].some((route) => isOnRoute(pathname, route)) ? audience : null;
}

/**
 * The portal's pages a demo has nothing on: AMPM turns a demo into an account, so it has no plan to
 * pay for, no wedding details, no budget or payments, nothing to approve or to ask for, and no chat (D-206, D-222,
 * D-318, D-320, D-323, D-325).
 * Its home says who to ask.
 */
const CLOSED_TO_A_DEMO: readonly string[] = [
  "/portal/approvals",
  "/portal/plan",
  "/portal/chat",
  "/portal/wedding/budget",
  "/portal/wedding/details",
  "/portal/wedding/payments",
  "/portal/wedding/requests",
];

/**
 * Where a person goes instead of a page that is not theirs: their own home from the other audience's
 * routes (an address typed or kept, a link meant for someone else) and a demo's home from the pages a
 * demo has nothing on. Null where the page is theirs, or belongs to nobody (sign-in, the gallery).
 */
export function homeInstead(
  pathname: string,
  principalType: PrincipalType,
): typeof STAFF_HOME | "/portal" | null {
  const isTheirs = chromeAudience(pathname, principalType) !== null;
  if (isAudienceRoute(pathname) && !isTheirs)
    return audienceOf(principalType) === "staff" ? STAFF_HOME : "/portal";
  const isClosed =
    principalType === "demo" && CLOSED_TO_A_DEMO.some((route) => isOnRoute(pathname, route));
  return isClosed ? "/portal" : null;
}

/**
 * Whether the route is the workspace's or the portal's, the only routes a wide window draws navigation
 * around (for one audience or the other). Sign-in, the gallery and the entry redirect are neither, so
 * the chrome has no use for `/me` there.
 */
export function isAudienceRoute(pathname: string): boolean {
  return Object.values(AUDIENCE_ROUTES).some((routes) =>
    routes.some((route) => isOnRoute(pathname, route)),
  );
}

/**
 * The audience whose routes alone hold this path, so the chrome can draw its frame (an empty rail, a
 * bar without the person) before `/me` answers and nothing shifts when it does: staff on the
 * workspace's routes, client on the portal's, null where both meet (`/account`) or neither does.
 */
export function routeAudience(pathname: string): Audience | null {
  const audiences = (Object.keys(AUDIENCE_ROUTES) as Audience[]).filter((audience) =>
    AUDIENCE_ROUTES[audience].some((route) => isOnRoute(pathname, route)),
  );
  return audiences.length === 1 ? (audiences[0] ?? null) : null;
}

/** Whether the route is one of the portal's (`/account` included), where a client may be at work. */
export function isPortalRoute(pathname: string): boolean {
  return AUDIENCE_ROUTES.client.some((route) => isOnRoute(pathname, route));
}
