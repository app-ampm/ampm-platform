import type { Href } from "expo-router";

import {
  isFeatureOn,
  staffAccessFor,
  type StaffAccess,
  type StaffAccessSource,
} from "@ampm/api-client";
import { WEDDINGS_FEATURE } from "@ampm/core";
import type { Subject } from "@ampm/policy";
import type { IconName } from "@ampm/ui";

import { ADMIN_SECTIONS } from "@/features/admin/admin-sections";

import { isOnRoute } from "./routes";

export type StaffAreaKey =
  | "home"
  | "chat"
  | "enquiries"
  | "leads"
  | "hotels"
  | "weddings"
  | "tasks"
  | "finance"
  | "settings";

/** The routes of the staff workspace's areas: each is the area's top-level screen. */
export type StaffAreaPath =
  | "/home"
  | "/chat"
  | "/enquiries"
  | "/leads"
  | "/hotels-admin"
  | "/weddings"
  | "/tasks"
  | "/finance"
  | "/account";

/** A page inside an area: the menu lists it under the area while the area is open. */
export interface StaffPage {
  readonly label: string;
  readonly href: Extract<Href, string>;
  /** The key a role must grant to see the page; `null` for everyone who has the area. */
  readonly permission: string | null;
  /** Also shown to a role whose grant is limited to records about one of these, as an area's own is. */
  readonly about?: readonly Subject[] | undefined;
  readonly isAboutEveryone?: boolean | undefined;
  /** The switch that must be on for the page to be there, in an area that is there without it (D-325). */
  readonly feature?: string | undefined;
}

export interface StaffArea {
  readonly key: StaffAreaKey;
  /** The menu's name for the area. */
  readonly label: string;
  /** The phone tab's short name. */
  readonly tabLabel: string;
  readonly icon: IconName;
  readonly href: StaffAreaPath;
  /** The read key a role must grant to see the area; `null` for an area every staff member has. */
  readonly permission: string | null;
  /**
   * Also shown to a role whose grant of the key is limited to records about one of these subjects
   * (`holdsFor`): Hotel's and Guest Relations' live chat (D-223).
   */
  readonly about?: readonly Subject[] | undefined;
  /**
   * The list behind it covers every client, so the server refuses a grant limited to the person's own
   * weddings (`can`, not `holds`): the entry stays out of their menu (a Project Manager's client
   * accounts).
   */
  readonly isAboutEveryone?: boolean | undefined;
  /**
   * The switch with which such a list narrows to the person's own weddings instead of being refused, so
   * the entry joins their menu (a Project Manager's enquiries, D-306).
   */
  readonly narrowsWith?: string | undefined;
  /** The switch that must be on for anyone to have the area (`MeResponse.features`, D-306). */
  readonly feature?: string | undefined;
  readonly pages?: readonly StaffPage[] | undefined;
}

/** The staff-management key only the Super Admin holds: the admin pages of Settings (TW-90, "Who: SA"). */
const ADMIN_PERMISSION = "admin.staff_users.update";

/** The admin console's landing: Settings on a phone, where its pages are a list rather than a menu. */
export const ADMIN_CONSOLE = "/admin";

/** Whether the person runs the platform: the admin pages of Settings. */
export function hasAdminConsole(me: StaffAccessSource): boolean {
  return staffAccessFor(me).holds(ADMIN_PERMISSION);
}

/** What every person has in Settings, then the admin pages for whoever runs the platform. */
const SETTINGS_PAGES: readonly StaffPage[] = [
  { label: "Your account", href: "/account", permission: null },
  { label: "Notifications", href: "/account/notifications", permission: null },
  ...ADMIN_SECTIONS.map(({ label, href }) => ({ label, href, permission: ADMIN_PERMISSION })),
];

/**
 * The admin workspace areas that exist today, in the menu's order (docs/design/festival-night.md §8):
 * what is waiting on AMPM first, then the rest. Weddings shows once its switch is on; Guests and Vendors
 * join with their modules.
 * Hiding an area is a convenience: the server still refuses what a role may not read.
 */
export const STAFF_AREAS: readonly StaffArea[] = [
  {
    // TW-01 (D-233): every staff member's dashboard, where sign-in lands; its cards follow the role.
    key: "home",
    label: "Home",
    tabLabel: "Home",
    icon: "home",
    href: "/home",
    permission: null,
  },
  {
    key: "chat",
    label: "Inbox",
    tabLabel: "Inbox",
    icon: "messages",
    href: "/chat",
    // TW-98 (D-223): every role the matrix lets read live chat (§5.9 row 259), its topics or not.
    permission: "creative.live_chat_conversations_messages.read",
    about: ["hotel", "guest"],
  },
  {
    key: "enquiries",
    label: "Enquiries",
    tabLabel: "Enquiries",
    // Not the board's bell, which every person reads as their notices.
    icon: "clipboard",
    href: "/enquiries",
    permission: "consultancy.enquiries.read",
    isAboutEveryone: true,
    narrowsWith: WEDDINGS_FEATURE,
  },
  {
    key: "leads",
    label: "Leads and clients",
    tabLabel: "Clients",
    icon: "contact",
    href: "/leads",
    permission: "crm.leads.read",
    pages: [
      { label: "Leads", href: "/leads", permission: null },
      {
        label: "Client accounts",
        href: "/leads/accounts",
        permission: "crm.accounts.read",
        isAboutEveryone: true,
      },
    ],
  },
  {
    key: "hotels",
    label: "Hotels",
    tabLabel: "Hotels",
    icon: "hotel",
    href: "/hotels-admin",
    // The catalogue + photo manager is the Hotel team's and Super Admin's surface (SM may manage media
    // rights too). Hotel-profile reads reach every role for look-ups, so the area is gated on a
    // media-management key only those roles hold.
    permission: "hotels.hotel_media_rights_status.update",
    pages: [
      { label: "All hotels", href: "/hotels-admin", permission: null },
      { label: "Destinations", href: "/hotels-admin/destinations", permission: null },
      {
        label: "Rates to check",
        href: "/hotels-admin/verifications",
        permission: "hotels.verifications.create",
      },
      {
        label: "Hotel forms",
        href: "/hotels-admin/requests",
        permission: "hotels.info_requests.read",
      },
      { label: "Import", href: "/hotels-admin/import", permission: null },
      {
        label: "Saved by clients",
        href: "/leads/saved-hotels",
        permission: "hotels.saved_hotels.read",
      },
    ],
  },
  {
    key: "weddings",
    label: "Weddings",
    tabLabel: "Weddings",
    icon: "heart",
    href: "/weddings",
    permission: "projects.wedding_projects.read",
    feature: WEDDINGS_FEATURE,
    pages: [
      { label: "All weddings", href: "/weddings", permission: null },
      {
        label: "New wedding",
        href: "/weddings/new",
        permission: "projects.wedding_projects.create",
      },
      {
        label: "Requests",
        href: "/weddings/requests",
        permission: "creative.client_requests.read",
        // The Hotel team reaches those about a hotel (§5.9, D-321).
        about: ["hotel"],
      },
    ],
  },
  {
    key: "tasks",
    label: "Tasks and operations",
    tabLabel: "Tasks",
    icon: "list-checks",
    href: "/tasks",
    // Every staff role has tasks of its own (§5.13), on weddings or on none (TW-70, D-319).
    permission: "tasks.tasks.read",
    feature: WEDDINGS_FEATURE,
  },
  {
    key: "finance",
    label: "Finance and reports",
    tabLabel: "Finance",
    icon: "rupee",
    href: "/finance",
    // The area's screen is the subscription status report (permission-matrix §5.16: SA, SM, FA), the
    // read Finance has, where its field-conditioned CRM grants refuse every list (D-127, D-128).
    permission: "reports.subscription_status_payment_history.read",
    pages: [
      { label: "Payments", href: "/finance", permission: null },
      {
        // What clients pay for their weddings, and what hotels and vendors ask for (TW-82, D-325).
        label: "Wedding payments",
        href: "/finance/weddings",
        permission: "crm.payment_milestones.read",
        feature: WEDDINGS_FEATURE,
      },
      {
        label: "Check against the bank",
        href: "/finance/reconciliation",
        permission: "crm.payments.read",
      },
      {
        label: "Where leads come from",
        href: "/leads/funnel",
        permission: "reports.lead_source_conversion_funnel.read",
      },
    ],
  },
  {
    key: "settings",
    label: "Settings",
    tabLabel: "More",
    icon: "settings",
    href: "/account",
    permission: null,
    pages: SETTINGS_PAGES,
  },
];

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
  if (isAboutEveryone ? access.can(permission) : access.holds(permission)) return true;
  return about.some((subject) => access.holdsFor(permission, { subjects: [subject] }));
}

/** Whether AMPM has the area, or the page, at all today: not one that is switched off. */
const exists = (me: StaffAccessSource, { feature }: Pick<StaffArea, "feature">): boolean =>
  feature === undefined || isFeatureOn(me, feature);

function grants(me: StaffAccessSource, access: StaffAccess, area: StaffArea): boolean {
  if (!exists(me, area)) return false;
  const key = area.permission;
  if (key === null || opens(access, area)) return true;
  return area.narrowsWith !== undefined && isFeatureOn(me, area.narrowsWith) && access.holds(key);
}

/**
 * The areas a signed-in principal sees, each with the pages their role opens: a staff member's granted
 * areas; nothing for anyone else. An area shows when the person holds its key in any scope (`holds`),
 * from a system role or a custom role's capabilities (D-164), and one whose list is about every client
 * only when the grant reaches every client (`isAboutEveryone`). Weddings and Tasks, and
 * the weddings' payments in Finance, are left out while weddings are switched off.
 */
export function staffAreasFor(me: StaffAccessSource): StaffArea[] {
  if (me.principal.type !== "staff") return [];
  const access = staffAccessFor(me);
  return STAFF_AREAS.filter((area) => grants(me, access, area)).map((area) => ({
    ...area,
    pages: area.pages?.filter((page) => exists(me, page) && opens(access, page)),
  }));
}

/** A phone's bar holds five tabs: these many areas, then More. */
const PHONE_AREAS = 4;

/**
 * The areas in a phone's order: the menu's, but someone who reaches only their own weddings has Weddings
 * and Tasks beside Home (Team-Weddings, Team-Tasks), since those are their work.
 */
function phoneOrder(me: StaffAccessSource, areas: readonly StaffArea[]): readonly StaffArea[] {
  const weddings = areas.find((area) => area.key === "weddings");
  if (!weddings?.permission || staffAccessFor(me).can(weddings.permission)) return areas;
  const isTheirWork = ({ key }: StaffArea): boolean => key === "weddings" || key === "tasks";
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

/** Whether the person's roles grant the area (`staffAreasFor`), so that nothing asks for it otherwise. */
export function hasStaffArea(me: StaffAccessSource, key: StaffAreaKey): boolean {
  return staffAreasFor(me).some((area) => area.key === key);
}

/**
 * Where a staff member lands after sign-in: the dashboard (TW-01, D-233), whatever their roles; it shows
 * the cards of the lists they may read, or says what happens next when there are none.
 */
export const STAFF_HOME: StaffAreaPath = "/home";
