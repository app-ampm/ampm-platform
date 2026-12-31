import type { IconName } from "@ampm/ui";

/* The drawing beside each page on the settings list of the team's new look, by the page's key. */
const ICONS: Readonly<Record<string, IconName>> = {
  account: "user",
  "account-notifications": "bell",
  help: "help",
  users: "users",
  roles: "shield-check",
  configuration: "sliders",
  plans: "package",
  "reference-data": "list-checks",
  "notification-templates": "message",
  legal: "stamp",
  audit: "history",
  notifications: "send",
  documents: "folder",
  "guest-data": "users-round",
  "hotel-contributors": "contact",
  "hotel-retention": "trash",
  developer: "laptop",
};

/** A page's drawing; the settings' own for one with none yet. */
export function settingsPageIcon(key: string): IconName {
  return ICONS[key] ?? "settings";
}
