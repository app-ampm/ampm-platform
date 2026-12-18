import type { Href } from "expo-router";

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
  | "hotel-contributors"
  | "hotel-retention";

export interface AdminSection {
  readonly key: AdminSectionKey;
  readonly href: Href;
  /** The short name on the section strip (T12: Roles, Plans and demo, Audit log). */
  readonly label: string;
  /** The name on the console's landing, and its one line below. */
  readonly title: string;
  readonly subtitle: string;
}

/*
 * The admin console's settings sections, in the console's order. The landing lists them and every
 * section page carries them as its strip, so the two can never disagree. The console shows every
 * section to everyone who reaches it (the rail gates the console itself); the server refuses a
 * section a role may not read.
 */
export const ADMIN_SECTIONS: readonly AdminSection[] = [
  {
    key: "users",
    href: "/admin/users",
    label: "Users",
    title: "Users and roles",
    subtitle: "Staff accounts, roles, authenticator and access",
  },
  {
    key: "roles",
    href: "/admin/roles",
    label: "Roles",
    title: "Roles and permissions",
    subtitle: "Every role and exactly what it can do",
  },
  {
    key: "plans",
    href: "/admin/plans",
    label: "Plans",
    title: "Plans and packages",
    subtitle: "The plans clients buy: price, term, modules, on sale or retired",
  },
  {
    key: "notifications",
    href: "/admin/notifications",
    label: "Notifications",
    title: "Notifications",
    subtitle: "Every notice the platform sent, and how it was delivered",
  },
  {
    key: "notification-templates",
    href: "/admin/notification-templates",
    label: "Templates",
    title: "Notification templates",
    subtitle: "The message templates sent on each channel",
  },
  {
    key: "configuration",
    href: "/admin/configuration",
    label: "Configuration",
    title: "Configuration",
    subtitle: "Platform thresholds, policies and feature switches",
  },
  {
    key: "reference-data",
    href: "/admin/reference-data",
    label: "Reference data",
    title: "Reference data",
    subtitle: "Lead sources, service types and the lead questionnaire",
  },
  {
    key: "legal",
    href: "/admin/legal",
    label: "Legal texts",
    title: "Legal texts",
    subtitle: "The privacy notice, terms and refund page the website shows",
  },
  {
    key: "audit",
    href: "/admin/audit",
    label: "Audit log",
    title: "Audit log",
    subtitle: "The append-only history of every change",
  },
  {
    key: "documents",
    href: "/admin/documents",
    label: "Documents",
    title: "Documents",
    subtitle: "Every record's files, and the access links opened to them",
  },
  {
    key: "hotel-contributors",
    href: "/admin/hotel-contributors",
    label: "Contributors",
    title: "Hotel contributors",
    subtitle: "Find, export, correct or mask the people who filled in a hotel's form",
  },
  {
    key: "hotel-retention",
    href: "/admin/hotel-retention",
    label: "Retention",
    title: "Retention clean-ups",
    subtitle: "Approve the hotel form's clean-ups once their periods have run",
  },
];
