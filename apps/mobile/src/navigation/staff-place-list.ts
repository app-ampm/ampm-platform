import type { IconName } from "@ampm/ui";

import { INBOX } from "./staff-area-list";
import type { StaffPage } from "./staff-area.types";

/*
 * The places of the team's new menu and the pages in each, in the menu's order (docs/planning/team-dashboard-plan.md
 * §3). Only where a page stands and what it is called: who may open it is in `staff-area-list.ts` alone, so a page
 * is never here without being there. The one page that is only here gathers others that are.
 */

export type StaffPlaceKey =
  | "home"
  | "inbox"
  | "clients"
  | "weddings"
  | "guests"
  | "hotels"
  | "vendors"
  | "money"
  | "settings";

export interface PlacePage {
  readonly label: string;
  readonly href: StaffPage["href"];
  /** The heading it stands under, in a place with many pages. */
  readonly group?: string | undefined;
  /** Stands off the pages before it, so that nobody opens it by mistake. */
  readonly isApart?: boolean | undefined;
  /** Something to do that has a button on the place's first page: only the full list of pages names it too. */
  readonly isAction?: boolean | undefined;
  /** The other pages of the place as one list: there for whoever has two of them or more. */
  readonly gathersOthers?: boolean | undefined;
}

export interface StaffPlace {
  readonly key: StaffPlaceKey;
  readonly label: string;
  readonly icon: IconName;
  readonly pages: readonly PlacePage[];
}

/** Everyone's own pages, then the platform's, as people look for them. */
const SETTINGS_PAGES: readonly PlacePage[] = [
  { label: "Your account", href: "/account", group: "You" },
  { label: "Notifications", href: "/account/notifications", group: "You" },
  { label: "Help", href: "/help", group: "You" },
  { label: "People", href: "/admin/users", group: "Your team" },
  { label: "Roles", href: "/admin/roles", group: "Your team" },
  { label: "Rules", href: "/admin/configuration", group: "How AMPM works" },
  { label: "Plans and demo", href: "/admin/plans", group: "How AMPM works" },
  { label: "Lists", href: "/admin/reference-data", group: "How AMPM works" },
  { label: "Message texts", href: "/admin/notification-templates", group: "Words" },
  { label: "Legal texts", href: "/admin/legal", group: "Words" },
  { label: "History", href: "/admin/audit", group: "Records" },
  { label: "Sent messages", href: "/admin/notifications", group: "Records" },
  { label: "All files", href: "/admin/documents", group: "Records" },
  { label: "Guests’ details", href: "/admin/guest-data", group: "Records" },
  { label: "Hotel contributors", href: "/admin/hotel-contributors", group: "Records" },
  { label: "Clean-ups", href: "/admin/hotel-retention", group: "Records" },
  // The last of all and apart: what is pressed there changes what everybody runs (D-440).
  { label: "Developer", href: "/admin/developer", group: "For the developer", isApart: true },
];

export const STAFF_PLACES: readonly StaffPlace[] = [
  {
    key: "home",
    label: "Home",
    icon: "home",
    pages: [
      { label: "Today", href: "/home" },
      { label: "Calendar", href: "/home/calendar" },
      { label: "Tasks", href: "/tasks" },
    ],
  },
  {
    key: "inbox",
    label: "Inbox",
    icon: "messages",
    pages: [
      { label: "Everything", href: INBOX, gathersOthers: true },
      { label: "Chats", href: "/chat" },
      { label: "Hotel requests", href: "/enquiries" },
      { label: "Families’ requests", href: "/weddings/requests" },
    ],
  },
  {
    key: "clients",
    label: "Clients",
    icon: "users",
    pages: [
      { label: "Leads", href: "/leads" },
      { label: "Client accounts", href: "/leads/accounts" },
      { label: "Where leads come from", href: "/leads/funnel" },
    ],
  },
  {
    key: "weddings",
    label: "Weddings",
    icon: "heart",
    pages: [
      { label: "All weddings", href: "/weddings" },
      { label: "Start a wedding", href: "/weddings/new", isAction: true },
    ],
  },
  {
    key: "guests",
    label: "Guests",
    icon: "users-round",
    pages: [
      { label: "Guest list", href: "/guests" },
      { label: "Find a guest", href: "/guests/find" },
      { label: "Headcount", href: "/guests/headcount" },
      { label: "Rooms", href: "/guests/rooms" },
      { label: "Travel", href: "/guests/travel" },
      { label: "Arrivals", href: "/guests/arrivals" },
      { label: "Departures", href: "/guests/departures" },
      { label: "Guest help", href: "/guests/help" },
      { label: "Calls and links", href: "/guests/links" },
      { label: "Add a household", href: "/guests/new", isAction: true },
      { label: "Import guests", href: "/guests/import", isAction: true },
    ],
  },
  {
    key: "hotels",
    label: "Hotels",
    icon: "hotel",
    pages: [
      { label: "All hotels", href: "/hotels-admin" },
      { label: "Places", href: "/hotels-admin/destinations" },
      { label: "Rates to check", href: "/hotels-admin/verifications" },
      { label: "Hotel forms", href: "/hotels-admin/requests" },
      { label: "Import", href: "/hotels-admin/import" },
      { label: "Saved by clients", href: "/leads/saved-hotels" },
    ],
  },
  {
    key: "vendors",
    label: "Vendors",
    icon: "store",
    pages: [
      { label: "All vendors", href: "/vendors" },
      { label: "What vendors do", href: "/vendors/categories" },
    ],
  },
  {
    key: "money",
    label: "Money",
    icon: "rupee",
    pages: [
      { label: "Wedding payments", href: "/finance/weddings" },
      { label: "Plan payments", href: "/finance" },
      { label: "Check against the bank", href: "/finance/reconciliation" },
      { label: "For the accountant", href: "/finance/books" },
      { label: "Reports", href: "/finance/reports" },
    ],
  },
  { key: "settings", label: "Settings", icon: "settings", pages: SETTINGS_PAGES },
];
