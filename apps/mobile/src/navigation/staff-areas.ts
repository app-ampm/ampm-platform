import {
  isFeatureOn,
  staffAccessFor,
  type StaffAccess,
  type StaffAccessSource,
} from "@ampm/api-client";

import { closestRoute } from "./routes";
import {
  ADMIN_CONSOLE,
  ADMIN_PERMISSION,
  INBOX,
  STAFF_AREAS,
  type StaffArea,
  type StaffAreaKey,
  type StaffAreaPath,
  type StaffPage,
} from "./staff-area-list";

/** Whether the person runs the platform: the admin pages of Settings. */
export function hasAdminConsole(me: StaffAccessSource): boolean {
  return staffAccessFor(me).holds(ADMIN_PERMISSION);
}

/**
 * Whether the role opens an entry of the menu: any grant of its key, one that reaches every client, or one for
 * records about something the entry names.
 */
function opens(
  access: StaffAccess,
  {
    permission,
    isAboutEveryone,
    about = [],
  }: Pick<StaffPage, "permission" | "isAboutEveryone" | "about">,
): boolean {
  if (permission === null) return true;
  const keys = typeof permission === "string" ? [permission] : permission;
  return keys.some(
    (key) =>
      (isAboutEveryone ? access.can(key) : access.holds(key)) ||
      about.some((subject) => access.holdsFor(key, { subjects: [subject] })),
  );
}

/** Whether AMPM has the area, or the page, at all today: not one that is switched off. */
const exists = (me: StaffAccessSource, { feature }: Pick<StaffArea, "feature">): boolean =>
  feature === undefined || isFeatureOn(me, feature);

/** Whether the role opens the area's own screen. */
function opensItself(me: StaffAccessSource, access: StaffAccess, area: StaffArea): boolean {
  const key = area.permission;
  if (key === null || opens(access, area)) return true;
  return area.narrowsWith !== undefined && isFeatureOn(me, area.narrowsWith) && access.holds(key);
}

/** The area as this person has it, with the pages their role opens; null when it is not theirs. */
function theirArea(me: StaffAccessSource, access: StaffAccess, area: StaffArea): StaffArea | null {
  if (!exists(me, area)) return null;
  const pages = area.pages?.filter((page) => exists(me, page) && opens(access, page));
  if (opensItself(me, access, area)) return { ...area, pages };
  // Only for a page its switch brought: with the switch off, nobody's menu is other than it was.
  const [first] = pages ?? [];
  const isThere = area.isAlsoItsPages && pages?.some(({ feature }) => feature !== undefined);
  return isThere && first ? { ...area, href: first.href, pages } : null;
}

/**
 * The areas a signed-in principal sees, each with the pages their role opens: a staff member's granted
 * areas; nothing for anyone else. An area shows when the person holds its key in any scope (`holds`),
 * from a system role or a custom role's capabilities (D-164), and one whose list is about every client
 * only when the grant reaches every client (`isAboutEveryone`). Weddings, Vendors and Tasks, and
 * the weddings' payments and reports in Finance, are left out while weddings are switched off.
 */
export function staffAreasFor(me: StaffAccessSource): StaffArea[] {
  if (me.principal.type !== "staff") return [];
  const access = staffAccessFor(me);
  return STAFF_AREAS.map((area) => theirArea(me, access, area)).filter((area) => area !== null);
}

/** A phone's bar holds five tabs: these many areas, then More. */
const PHONE_AREAS = 4;

const KEEPS_VENDORS = "vendors.vendor_profiles_client_fields.update";

/**
 * The areas in a phone's order: the menu's, but someone who reaches only their own weddings has Weddings
 * and Tasks beside Home (Team-Weddings, Team-Tasks), since those are their work, and so are Vendors for
 * the one who keeps them (D-329).
 */
function phoneOrder(me: StaffAccessSource, areas: readonly StaffArea[]): readonly StaffArea[] {
  const weddings = areas.find((area) => area.key === "weddings");
  const access = staffAccessFor(me);
  if (!weddings?.permission || access.can(weddings.permission)) return areas;
  const theirs = ["weddings", "tasks", ...(access.can(KEEPS_VENDORS) ? ["vendors"] : [])];
  const isTheirWork = ({ key }: StaffArea): boolean => theirs.includes(key);
  const [home, ...rest] = areas.filter((area) => !isTheirWork(area));
  return home ? [home, ...areas.filter(isTheirWork), ...rest] : areas;
}

/**
 * How a phone shares out the areas: the person's first four are tabs, the rest wait in More, which is
 * Settings under its phone name.
 */
export function phoneAreasFor(me: StaffAccessSource): {
  readonly tabs: readonly StaffArea[];
  readonly inMore: readonly StaffArea[];
} {
  const areas = staffAreasFor(me);
  const work = phoneOrder(
    me,
    areas.filter((area) => area.key !== "settings"),
  );
  const more = areas.filter((area) => area.key === "settings");
  return { tabs: [...work.slice(0, PHONE_AREAS), ...more], inMore: work.slice(PHONE_AREAS) };
}

/**
 * The areas a staff member's roles leave out, which More names instead of drawing them locked: never one
 * that is switched off, which nobody has.
 */
export function otherStaffAreas(me: StaffAccessSource): readonly StaffArea[] {
  const mine = new Set(staffAreasFor(me).map((area) => area.key));
  return STAFF_AREAS.filter((area) => exists(me, area) && !mine.has(area.key));
}

/** The pages of an area that its menu does not list: the admin landing, and the new menu's one list of who waits. */
const UNLISTED: Readonly<Partial<Record<StaffAreaKey, string>>> = {
  settings: ADMIN_CONSOLE,
  chat: INBOX,
};

/** The routes an area answers for: its own, its pages', and the one its menu does not list. */
function routesOf(area: StaffArea): readonly string[] {
  const pages = (area.pages ?? []).map((page) => page.href);
  const unlisted = UNLISTED[area.key];
  return [area.href, ...pages, ...(unlisted === undefined ? [] : [unlisted])];
}

/** The addresses of an area's pages, or its own where it lists none. */
const pagesOf = ({ href, pages = [] }: StaffArea): readonly string[] =>
  pages.length > 0 ? pages.map((page) => page.href) : [href];

/** Every page of the menu this person's roles open, by its address. */
export function staffPagesFor(me: StaffAccessSource): ReadonlySet<string> {
  return new Set(staffAreasFor(me).flatMap(pagesOf));
}

/** Every page AMPM has today, for this person or not: never one that is switched off. */
export function staffPagesThereAre(me: StaffAccessSource): ReadonlySet<string> {
  const areas = STAFF_AREAS.filter((area) => exists(me, area));
  return new Set(
    areas.flatMap((area) =>
      pagesOf({ ...area, pages: area.pages?.filter((page) => exists(me, page)) }),
    ),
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

/** Whether the person's roles grant the area (`staffAreasFor`), so that nothing asks for it otherwise. */
export function hasStaffArea(me: StaffAccessSource, key: StaffAreaKey): boolean {
  return staffAreasFor(me).some((area) => area.key === key);
}

/**
 * Where a staff member lands after sign-in: the dashboard (TW-01, D-233), whatever their roles; it shows
 * the cards of the lists they may read, or says what happens next when there are none.
 */
export const STAFF_HOME: StaffAreaPath = "/home";
