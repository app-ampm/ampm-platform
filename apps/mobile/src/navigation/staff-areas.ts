import {
  isFeatureOn,
  staffAccessFor,
  type StaffAccess,
  type StaffAccessSource,
} from "@ampm/api-client";

import { ADMIN_PERMISSION, STAFF_AREAS } from "./staff-area-list";
import type { StaffArea, StaffAreaKey, StaffPage } from "./staff-area.types";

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

/** Whether the role opens a page there is today, by its own keys or by the one a second switch brought. */
const opensPage = (me: StaffAccessSource, access: StaffAccess, page: StaffPage): boolean =>
  exists(me, page) &&
  (opens(access, page) ||
    (page.alsoWith !== undefined && exists(me, page.alsoWith) && opens(access, page.alsoWith)));

/** Whether the role opens the area's own screen. */
function opensItself(me: StaffAccessSource, access: StaffAccess, area: StaffArea): boolean {
  const key = area.permission;
  if (key === null || opens(access, area)) return true;
  return area.narrowsWith !== undefined && isFeatureOn(me, area.narrowsWith) && access.holds(key);
}

/** The area as this person has it, with the pages their role opens; null when it is not theirs. */
function theirArea(me: StaffAccessSource, access: StaffAccess, area: StaffArea): StaffArea | null {
  if (!exists(me, area)) return null;
  const pages = area.pages?.filter((page) => opensPage(me, access, page));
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
/** The RSVP team's alone among those on their own weddings; a Project Manager's guests wait in More. */
const KEEPS_GUESTS = "guests.family_groups_guests_standard.delete";

/**
 * The areas in a phone's order: the menu's, but someone who reaches only their own weddings has Weddings
 * and Tasks beside Home (Team-Weddings, Team-Tasks), since those are their work, and so are Vendors and
 * Guests for the ones who keep them (D-329, D-357).
 */
function phoneOrder(me: StaffAccessSource, areas: readonly StaffArea[]): readonly StaffArea[] {
  const weddings = areas.find((area) => area.key === "weddings");
  const access = staffAccessFor(me);
  if (!weddings?.permission || access.can(weddings.permission)) return areas;
  const theirs = [
    "weddings",
    "tasks",
    ...(access.can(KEEPS_VENDORS) ? ["vendors"] : []),
    ...(access.holds(KEEPS_GUESTS) ? ["guests"] : []),
  ];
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

/** Whether the person's roles grant the area (`staffAreasFor`), so that nothing asks for it otherwise. */
export function hasStaffArea(me: StaffAccessSource, key: StaffAreaKey): boolean {
  return staffAreasFor(me).some((area) => area.key === key);
}
