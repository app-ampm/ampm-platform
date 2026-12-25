import { usePathname } from "expo-router";

import { useMe } from "@ampm/api-client";
import { TabBar, type TabBarItem } from "@ampm/ui";

import { ClientTabBar, StaffTabBar, TeamTabBar } from "@/areas/menus";
import { useIsSignedIn } from "@/lib/session";

import { audienceOf, isOnRoute } from "./routes";
import { DockedTabBar, useTabBarDock } from "./tab-bar-dock";
import { TAB_BAR_TEST_ID } from "./tab-bar.types";
import { hasTeamLook } from "./team-look";
import { useAreaNavigation } from "./use-area-navigation";
import { useWindowClass } from "./use-window-class";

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
      testID={TAB_BAR_TEST_ID}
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
  return hasTeamLook(me.data) ? <TeamTabBar {...bar} /> : <StaffTabBar {...bar} />;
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
