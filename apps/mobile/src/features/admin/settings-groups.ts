import type { Href } from "expo-router";

import { isFeatureOn } from "@ampm/api-client";
import type { MeResponse } from "@ampm/core";

import type { PlacePage } from "@/navigation/staff-place-list";
import { staffPlacesFor } from "@/navigation/staff-places";
import { hasTeamLook } from "@/navigation/team-look";

import { ADMIN_SECTIONS, type AdminSection } from "./admin-sections";

/** A page on the settings list. */
export interface SettingsPage {
  readonly key: string;
  readonly href: Extract<Href, string>;
  readonly label: string;
  /** What the page is for, in one line. */
  readonly subtitle: string;
}

export interface SettingsGroup {
  /** The name over its pages; none where they are one list. */
  readonly label?: string | undefined;
  readonly pages: readonly SettingsPage[];
  /** Stands off the groups before it, so that nobody opens it by mistake. */
  readonly isApart?: boolean | undefined;
}

/** The person's own pages, which a phone has in its menu instead. */
const OWN_PAGES: readonly SettingsPage[] = [
  {
    key: "account",
    href: "/account",
    label: "Your account",
    subtitle: "Who you are here, and what we send you",
  },
  {
    key: "account-notifications",
    href: "/account/notifications",
    label: "Notifications",
    subtitle: "What happened, the newest first",
  },
  { key: "help", href: "/help", label: "Help", subtitle: "What each of your pages is for" },
];

const PAGES: ReadonlyMap<string, SettingsPage> = new Map(
  [...OWN_PAGES, ...ADMIN_SECTIONS].map((page) => [page.href, page]),
);

/** The menu's pages with their one line each, under the menu's own names. */
function groupsOf(pages: readonly PlacePage[]): readonly SettingsGroup[] {
  const groups = new Map<string | undefined, SettingsGroup>();
  for (const { href, label, group, isApart } of pages) {
    const page = PAGES.get(href);
    if (!page) continue;
    const before = groups.get(group) ?? { label: group, pages: [], isApart };
    groups.set(group, { ...before, pages: [...before.pages, { ...page, label }] });
  }
  return [...groups.values()];
}

/**
 * The settings list: one list of the platform's pages with the developer's apart, or, for whoever has the team's new menu, the groups of that
 * menu. A phone leaves out the person's own pages, which its Menu holds already.
 *
 *   settingsGroups(me, false).map(({ label }) => label); // ["Your team", "How AMPM works", "Words", "Records", "For the developer"]
 */
export function settingsGroups(
  me: MeResponse | undefined,
  hasOwnPages: boolean,
): readonly SettingsGroup[] {
  if (!me || !hasTeamLook(me)) {
    const isThere = ({ feature }: AdminSection): boolean => !feature || isFeatureOn(me, feature);
    const isDeveloper = ({ key }: AdminSection): boolean => key === "developer";
    return [
      { pages: ADMIN_SECTIONS.filter((section) => isThere(section) && !isDeveloper(section)) },
      { label: "For the developer", pages: ADMIN_SECTIONS.filter(isDeveloper), isApart: true },
    ];
  }
  const pages = staffPlacesFor(me).find(({ key }) => key === "settings")?.pages ?? [];
  return groupsOf(
    pages.filter(({ href }) => hasOwnPages || !OWN_PAGES.some((page) => page.href === href)),
  );
}
