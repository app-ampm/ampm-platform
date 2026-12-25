import { usePathname } from "expo-router";

import { useMe } from "@ampm/api-client";
import type { MeResponse } from "@ampm/core";
import { TabBar, type TabBarItem } from "@ampm/ui";

import { useIsSignedIn } from "@/lib/session";

import { activeClientArea, clientAreasFor } from "./client-areas";
import { useClientChatUnread } from "./client-chat";
import { audienceOf, isOnRoute } from "./routes";
import { activeStaffArea, phoneAreasFor } from "./staff-areas";
import { hasTeamLook } from "./staff-places";
import { DockedTabBar, useTabBarDock } from "./tab-bar-dock";
import { TeamTabBar } from "./team-tab-bar";
import { useAreaNavigation } from "./use-area-navigation";
import { useClientWaiting } from "./use-client-waiting";
import { useStaffWaiting } from "./use-staff-waiting";
import { useUnreadNoticeCount } from "./use-unread-notices";
import { useWindowClass } from "./use-window-class";

const TEST_ID = "app-tab-bar";

interface PersonTabBarProps {
  readonly me: MeResponse;
  readonly pathname: string;
}

/**
 * The team's tabs: the first four areas the person's roles grant, then More with the rest and their
 * account. Gold counts say who is waiting on AMPM.
 */
function StaffTabBar({ me, pathname }: PersonTabBarProps) {
  const { open } = useAreaNavigation();
  const waiting = useStaffWaiting(me);
  const unread = useUnreadNoticeCount();
  const { tabs } = phoneAreasFor(me);
  const active = activeStaffArea(pathname)?.key ?? "";
  // An area that waits in More shows More as the open tab.
  const isTab = tabs.some((area) => area.key === active);
  return (
    <TabBar
      items={tabs.map((area) => ({
        key: area.key,
        label: area.tabLabel,
        icon: area.key === "settings" ? "menu" : area.icon,
        href: area.href,
        badge: area.key === "settings" ? unread : waiting[area.key],
      }))}
      activeKey={isTab || active === "" ? active : "settings"}
      onSelect={(key) => {
        const area = tabs.find((candidate) => candidate.key === key);
        if (area) open(area.href);
      }}
      testID={TEST_ID}
    />
  );
}

/**
 * The client app's tabs; a locked one opens the page that explains it. Gold counts say what waits for
 * them: a proposal to answer, notices they have not seen, and on Home the chats AMPM has answered. A phone
 * opens the chat from Home's card and shows it under Home; wider windows give it a pill of its own.
 */
function ClientTabBar({ me, pathname }: PersonTabBarProps) {
  const { open } = useAreaNavigation();
  const waiting = { ...useClientWaiting(), home: useClientChatUnread() };
  const areas = clientAreasFor(me);
  return (
    <TabBar
      items={areas.map(({ key, label, icon, href, locked }) => ({
        key,
        label,
        icon,
        href,
        locked,
        badge: waiting[key],
      }))}
      activeKey={activeClientArea(pathname, me)?.key ?? ""}
      onSelect={(key) => {
        const area = areas.find((candidate) => candidate.key === key);
        if (area) open(area.href);
      }}
      testID={TEST_ID}
    />
  );
}

const FALLBACK_TABS: readonly TabBarItem[] = [
  { key: "more", label: "More", icon: "menu", href: "/account" },
];

/**
 * When `/me` cannot be read (it failed, or there is no session to ask it with), the person's areas
 * are unknown and the layout draws no rail or top navigation at any width, so the bar keeps one tab:
 * More, the account screen, which retries `/me`, keeps sign-out in reach and offers sign-in without a
 * session. Without it a screen that still loads (a staff list) would be a dead end.
 */
function FallbackTabBar({ pathname }: { readonly pathname: string }) {
  const { open } = useAreaNavigation();
  return (
    <TabBar
      items={FALLBACK_TABS}
      activeKey={isOnRoute(pathname, "/account") ? "more" : ""}
      onSelect={() => open("/account")}
      testID={TEST_ID}
    />
  );
}

/**
 * The bar itself: the tab showing is read from the path. Nothing while /me loads; only More when it fails
 * or there is no session (at any width); nothing on 768 and wider otherwise, where the layout draws the
 * rail or the top navigation instead. Without a session /me is never asked: it could only be refused, and
 * refused again on every window focus. Signing in or out renders the bar again (`useIsSignedIn`), so a
 * bar left mounted under the next screen follows the session.
 */
function PersonTabBar() {
  const hasSession = useIsSignedIn();
  const me = useMe({ enabled: hasSession });
  const pathname = usePathname();
  const { isWide } = useWindowClass();
  if (!me.data) {
    return me.isError || !hasSession ? <FallbackTabBar pathname={pathname} /> : null;
  }
  if (isWide) return null;
  const bar = { me: me.data, pathname };
  if (audienceOf(me.data.principal.type) === "client") return <ClientTabBar {...bar} />;
  if (hasTeamLook(me.data)) return <TeamTabBar {...bar} testID={TEST_ID} />;
  return <StaffTabBar {...bar} />;
}

/**
 * The phone's tab bar for whoever is signed in. Route files hand it to their top-level screen
 * (`<HotelsScreen tabBar={<AppTabBar />} />`, which passes it to `Screen`): a client gets Home,
 * Hotels, Enquiries, Wedding (locked until AMPM is appointed) and More, with Approvals in place of
 * Enquiries once the wedding is theirs (D-318); a staff member their first four areas and More, or the tabs of
 * the team's new menu (`TeamTabBar`). In the phone app the page only asks for the one bar that lies over all of them
 * (`TabBarDock`), so it stays still from page to page; in a browser, whose pages do not move, the page
 * draws it.
 */
export function AppTabBar() {
  const askForBar = useTabBarDock();
  return askForBar ? <DockedTabBar askForBar={askForBar} /> : <PersonTabBar />;
}
