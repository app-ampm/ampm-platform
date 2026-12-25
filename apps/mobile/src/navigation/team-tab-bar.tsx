import type { MeResponse } from "@ampm/core";
import { TabBar, type TabBarItem } from "@ampm/ui";

import type { StaffPlace } from "./staff-place-list";
import { activePhoneTab, phonePlacesFor, type PhoneTab } from "./staff-places";
import { useAreaNavigation } from "./use-area-navigation";
import { useTeamWaiting, type TeamWaiting } from "./use-team-waiting";

export interface TeamTabBarProps {
  readonly me: MeResponse;
  readonly pathname: string;
  readonly testID: string;
}

/** The page that holds the rest: the other places, the settings, the notices and the way out. */
const MENU = { key: "menu", label: "Menu", icon: "menu", href: "/account" } as const;

/** What waits in a tab: on its pages, but for one that has a tab of its own beside it. */
function waitingIn(tab: PhoneTab, tabs: readonly PhoneTab[], waiting: TeamWaiting) {
  const others = new Set<string>(tabs.filter(({ key }) => key !== tab.key).map(({ href }) => href));
  return waiting.in({ pages: tab.pages.filter(({ href }) => !others.has(href)) }).badge;
}

/** What waits in the Menu: in the places there, and the notices they have not seen. */
function waitingInMenu(places: readonly StaffPlace[], waiting: TeamWaiting): number {
  return places.reduce((total, place) => {
    const { badge = 0, count = 0 } = waiting.in(place);
    return total + badge + count;
  }, 0);
}

/**
 * The phone's tabs with the team's new menu: the places the person works in most, then Menu with the rest. Gold
 * counts say what waits for them.
 *
 *   <TeamTabBar me={me} pathname="/leads" testID="app-tab-bar" />
 */
export function TeamTabBar({ me, pathname, testID }: TeamTabBarProps) {
  const { open } = useAreaNavigation();
  const waiting = useTeamWaiting(me);
  const { tabs, inMenu } = phonePlacesFor(me);
  const items: readonly TabBarItem[] = [
    ...tabs.map((tab) => {
      const { key, label, icon, href } = tab;
      return { key, label, icon, href, badge: waitingIn(tab, tabs, waiting) };
    }),
    { ...MENU, badge: waitingInMenu(inMenu, waiting) },
  ];
  return (
    <TabBar
      items={items}
      activeKey={activePhoneTab(pathname, tabs)}
      onSelect={(key) => open(tabs.find((tab) => tab.key === key)?.href ?? MENU.href)}
      testID={testID}
    />
  );
}
