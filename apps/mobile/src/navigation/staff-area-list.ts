import type { Href } from "expo-router";

import { GUESTS_FEATURE, WEDDINGS_FEATURE } from "@ampm/core";
import { BOOKS_KEY, reportKey, WEDDING_REPORTS, type Subject } from "@ampm/policy";
import type { IconName } from "@ampm/ui";

import { ADMIN_SECTIONS } from "@/features/admin/admin-sections";

/* The staff workspace's areas and their pages, in the menu's order. Who sees which is in `staff-areas.ts`. */

export type StaffAreaKey =
  | "home"
  | "chat"
  | "enquiries"
  | "leads"
  | "hotels"
  | "weddings"
  | "guests"
  | "vendors"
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
  | "/guests"
  | "/vendors"
  | "/tasks"
  | "/finance"
  | "/account";

/** A page inside an area: the menu lists it under the area while the area is open. */
export interface StaffPage {
  readonly label: string;
  readonly href: Extract<Href, string>;
  /** The key a role must grant to see the page, or any one of several; `null` for everyone who has the area. */
  readonly permission: string | readonly string[] | null;
  /** Also shown to a role whose grant is limited to records about one of these, as an area's own is. */
  readonly about?: readonly Subject[] | undefined;
  readonly isAboutEveryone?: boolean | undefined;
  /** The switch that must be on for the page to be there, in an area that is there without it (D-325). */
  readonly feature?: string | undefined;
  /** One more key that opens it, for as long as a second switch is on: the guests' report among the reports (D-377). */
  readonly alsoWith?: { readonly feature: string; readonly permission: string } | undefined;
}

export interface StaffArea {
  readonly key: StaffAreaKey;
  /** The menu's name for the area. */
  readonly label: string;
  /** The phone tab's short name. */
  readonly tabLabel: string;
  readonly icon: IconName;
  /** Its own screen; for whoever has only pages of it (`isAlsoItsPages`), the first of theirs. */
  readonly href: StaffPage["href"];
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
  /**
   * Also there for a role that doesn't open its own screen but does open a page a switch brought: a Project
   * Manager's reports, in Finance (D-342).
   */
  readonly isAlsoItsPages?: boolean | undefined;
  readonly pages?: readonly StaffPage[] | undefined;
}

/** The staff-management key only the Super Admin holds: the admin pages of Settings (TW-90, "Who: SA"). */
export const ADMIN_PERMISSION = "admin.staff_users.update";

/** What opens the weddings, and with them the calendar of what is on (TW-02). */
const READ_WEDDINGS = "projects.wedding_projects.read";

/** What clients owe and hold: Finance's own screen (permission-matrix §5.16). */
const READ_SUBSCRIPTIONS = "reports.subscription_status_payment_history.read";

/** What runs a report over the weddings: each has a right of its own, and any of them opens the page (TW-83). */
const RUN_REPORTS = [
  ...new Set(
    WEDDING_REPORTS.filter((report) => report !== "guests").map((report) =>
      reportKey(report, "read"),
    ),
  ),
];
/** The report of the guests, which is there while their switch is on. */
const RUN_GUEST_REPORT = reportKey("guests", "read");

/** The admin console's landing: Settings on a phone, where its pages are a list rather than a menu. */
export const ADMIN_CONSOLE = "/admin";

/** Everyone who waits for AMPM in one list: the first page of the Inbox in the team's new menu alone. */
export const INBOX = "/inbox";

/** What every person has in Settings, then the admin pages for whoever runs the platform. */
const SETTINGS_PAGES: readonly StaffPage[] = [
  { label: "Your account", href: "/account", permission: null },
  { label: "Notifications", href: "/account/notifications", permission: null },
  ...ADMIN_SECTIONS.map(({ label, href, feature }) => ({
    ...{ label, href, feature },
    permission: ADMIN_PERMISSION,
  })),
];

/**
 * The admin workspace areas that exist today, in the menu's order (docs/design/festival-night.md §8):
 * what is waiting on AMPM first, then the rest. Weddings and Vendors show once the weddings' switch is on, and
 * Guests once its own is on as well.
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
    // Neither is there while weddings are switched off: a list of one page would only repeat the area.
    pages: [
      { label: "Today", href: "/home", permission: READ_WEDDINGS, feature: WEDDINGS_FEATURE },
      {
        label: "Calendar",
        href: "/home/calendar",
        permission: READ_WEDDINGS,
        feature: WEDDINGS_FEATURE,
      },
    ],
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
    key: "guests",
    label: "Guests",
    tabLabel: "Guests",
    icon: "users-round",
    href: "/guests",
    // On their own weddings, for all but the Super Admin (TW-50, D-354).
    permission: "guests.family_groups_guests_standard.read",
    feature: GUESTS_FEATURE,
    pages: [
      { label: "Guest list", href: "/guests", permission: null },
      { label: "Find a guest", href: "/guests/find", permission: null },
      { label: "Headcount", href: "/guests/headcount", permission: "guests.attendance.read" },
      {
        label: "Rooms",
        href: "/guests/rooms",
        permission: "rooms.room_allocations_occupants.read",
      },
      { label: "Travel", href: "/guests/travel", permission: "rooms.travel_segments.read" },
      { label: "Arrivals", href: "/guests/arrivals", permission: "rooms.travel_segments.read" },
      {
        label: "Guest help",
        href: "/guests/help",
        permission: "guests.guest_support_requests.read",
      },
      {
        label: "Calls and links",
        href: "/guests/links",
        permission: "guests.rsvp_tokens.read",
      },
      {
        label: "Add a household",
        href: "/guests/new",
        permission: "guests.family_groups_guests_standard.create",
      },
      {
        label: "Import guests",
        href: "/guests/import",
        permission: "guests.family_groups_guests_standard.create",
      },
    ],
  },
  {
    key: "vendors",
    label: "Vendors",
    tabLabel: "Vendors",
    icon: "truck",
    href: "/vendors",
    // AMPM's own list (TW-60, D-329): a role that reads no private part of it still finds a vendor here.
    permission: "vendors.vendor_profiles_client_fields.read",
    feature: WEDDINGS_FEATURE,
    pages: [
      { label: "All vendors", href: "/vendors", permission: null },
      {
        label: "What vendors do",
        href: "/vendors/categories",
        permission: "vendors.vendor_categories.update",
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
    permission: READ_SUBSCRIPTIONS,
    isAlsoItsPages: true,
    pages: [
      { label: "Payments", href: "/finance", permission: READ_SUBSCRIPTIONS },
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
        label: "Reports",
        href: "/finance/reports",
        permission: RUN_REPORTS,
        feature: WEDDINGS_FEATURE,
        alsoWith: { feature: GUESTS_FEATURE, permission: RUN_GUEST_REPORT },
      },
      {
        // Every invoice, payment and cost of some days, as an Excel file (D-343).
        label: "For the accountant",
        href: "/finance/books",
        permission: BOOKS_KEY,
        feature: WEDDINGS_FEATURE,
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
