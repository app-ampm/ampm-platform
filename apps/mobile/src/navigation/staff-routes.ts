import { isOnRoute } from "./routes";
import { ADMIN_CONSOLE, STAFF_AREAS, type StaffArea, type StaffAreaPath } from "./staff-area-list";

/*
 * Where the workspace's areas live. Every page of the app asks this, a client's too, so who may open an area is kept
 * apart (`staff-areas.ts`): that needs the permission matrix, which only the team's pages fetch (D-351).
 */

/**
 * Where a staff member lands after sign-in: the dashboard (TW-01, D-233), whatever their roles; it shows
 * the cards of the lists they may read, or says what happens next when there are none.
 */
export const STAFF_HOME: StaffAreaPath = "/home";

/** The routes an area answers for: its own, its pages', and the admin landing for Settings. */
function routesOf(area: StaffArea): readonly string[] {
  const pages = (area.pages ?? []).map((page) => page.href);
  return [area.href, ...pages, ...(area.key === "settings" ? [ADMIN_CONSOLE] : [])];
}

/** The longest of the routes the path is on, or null: "/leads/funnel" is a page of Finance, not a lead. */
function closestRoute(pathname: string, routes: readonly string[]): string | null {
  return routes
    .filter((route) => isOnRoute(pathname, route))
    .reduce<string | null>(
      (best, route) => (route.length > (best?.length ?? 0) ? route : best),
      null,
    );
}

/** Every route of the workspace, for the chrome around it. */
export const STAFF_ROUTES: readonly string[] = [...new Set(STAFF_AREAS.flatMap(routesOf))];

/** The area whose screen is showing, from the path: "/leads/123" is in Leads and clients. */
export function activeStaffArea(pathname: string): StaffArea | undefined {
  const route = closestRoute(pathname, STAFF_ROUTES);
  return route === null ? undefined : STAFF_AREAS.find((area) => routesOf(area).includes(route));
}

/** The page of that area the path is on: "/leads/accounts/7" is in Client accounts. */
export function activeStaffPage(pathname: string): string | undefined {
  const pages = activeStaffArea(pathname)?.pages ?? [];
  return (
    closestRoute(
      pathname,
      pages.map((page) => page.href),
    ) ?? undefined
  );
}
