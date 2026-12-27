import type { Href } from "expo-router";

import { GUESTS_FEATURE } from "@ampm/core";

/** A settings section's key: the last part of its route under `/admin`. */
export type AdminSectionKey =
  | "users"
  | "roles"
  | "plans"
  | "notifications"
  | "notification-templates"
  | "configuration"
  | "reference-data"
  | "legal"
  | "audit"
  | "documents"
  | "guest-data"
  | "hotel-contributors"
  | "hotel-retention"
  | "developer";

export interface AdminSection {
  readonly key: AdminSectionKey;
  readonly href: Extract<Href, string>;
  /** The page's name in the menu and on the settings list. */
  readonly label: string;
  /** What the page is for, in one line on the settings list. */
  readonly subtitle: string;
  /** The switch that must be on for the page to be there. */
  readonly feature?: string | undefined;
}

/*
 * The settings pages of whoever runs the platform, in the menu's order. The staff menu lists them under
 * Settings (navigation/staff-areas.ts) and the settings list shows them where the menu has no room for
 * its labels, so the two can never disagree. Hiding a page is a convenience: the server refuses what a
 * role may not read.
 */
export const ADMIN_SECTIONS: readonly AdminSection[] = [
  {
    key: "users",
    href: "/admin/users",
    label: "People",
    subtitle: "Your team, and what each of them can open",
  },
  {
    key: "roles",
    href: "/admin/roles",
    label: "Roles",
    subtitle: "What each role can open",
  },
  {
    key: "plans",
    href: "/admin/plans",
    label: "Plans and demo",
    subtitle: "What clients pay for, and for how long",
  },
  {
    key: "reference-data",
    href: "/admin/reference-data",
    label: "Lists",
    subtitle: "How leads find us, the services we offer, and what we ask a new lead",
  },
  {
    key: "notification-templates",
    href: "/admin/notification-templates",
    label: "Messages",
    subtitle: "The words of every message AMPM sends",
  },
  {
    key: "configuration",
    href: "/admin/configuration",
    label: "Rules",
    subtitle: "The limits AMPM works by",
  },
  {
    key: "audit",
    href: "/admin/audit",
    label: "History",
    subtitle: "Everything anyone changed, opened or downloaded",
  },
  {
    key: "notifications",
    href: "/admin/notifications",
    label: "Sent messages",
    subtitle: "Every message that went out, and whether it arrived",
  },
  {
    key: "legal",
    href: "/admin/legal",
    label: "Legal texts",
    subtitle: "The privacy notice, the terms and the refund page",
  },
  {
    key: "documents",
    href: "/admin/documents",
    label: "Files",
    subtitle: "Every file AMPM keeps, and the links that open them",
  },
  {
    key: "guest-data",
    href: "/admin/guest-data",
    label: "Guests’ details",
    subtitle: "When a guest asks what we hold of them, or asks us to erase it",
    feature: GUESTS_FEATURE,
  },
  {
    key: "hotel-contributors",
    href: "/admin/hotel-contributors",
    label: "Hotel contributors",
    subtitle: "The people who filled in a hotel’s form",
  },
  {
    key: "hotel-retention",
    href: "/admin/hotel-retention",
    label: "Clean-ups",
    subtitle: "Details whose keeping time has run out, for you to approve",
  },
  {
    key: "developer",
    href: "/admin/developer",
    label: "Developer",
    subtitle: "New versions, the phone apps, and the keys AMPM works with",
  },
];
