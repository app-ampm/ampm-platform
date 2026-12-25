import { usePathname } from "expo-router";
import { useCallback, useMemo, useState, type ReactNode } from "react";
import { View, type LayoutChangeEvent } from "react-native";
import {
  SafeAreaInsetsContext,
  useSafeAreaInsets,
  type EdgeInsets,
} from "react-native-safe-area-context";

import { useMe } from "@ampm/api-client";
import type { MeResponse } from "@ampm/core";
import { sizes, spacingPx } from "@ampm/tokens";
import { ScreenFrameProvider, type ScreenFrame } from "@ampm/ui";

import { useIsSignedIn } from "@/lib/session";

import { chromeAudience, isAudienceRoute, routeAudience } from "./chrome-audience";
import { ClientChatPresence } from "./client-chat";
import { ClientTopNav } from "./client-top-nav";
import { OwnSideGuard } from "./own-side-guard";
import type { Audience } from "./routes";
import { StaffRail } from "./staff-rail";
import { TeamLookContext, useTeamLook, type TeamLook } from "./team-look";
import { teamMenuAt, type TeamMenu } from "./team-menu";
import { TeamNav } from "./team-nav";
import { useWindowClass } from "./use-window-class";

const remPx = (rem: string) => Number.parseFloat(rem) * 16;

/** The top navigation's room before it is measured: 20 above and below a pill of 48 with 5 round it. */
const TOP_NAV_ROOM = 2 * spacingPx["5"] + 2 * spacingPx["1.25"] + spacingPx["12"];

/**
 * The navigation that is drawn: the portal's bar, the team's whole menu or its folded one, or the team's new menu,
 * alone or with the list of a place's pages beside it.
 */
type Nav = "bar" | "whole" | "folded" | "places" | "placesAndPages";

/** The room each takes before it is measured, on its own side of the window. */
const ROOM: Record<Nav, number> = {
  bar: TOP_NAV_ROOM,
  whole: remPx(sizes.rail),
  folded: spacingPx["20"],
  places: spacingPx["20"],
  placesAndPages: spacingPx["20"] + remPx(sizes.pages),
};

const NAV_TEST_ID = "app-chrome-nav";

const FRAME: Record<Audience, ScreenFrame> = { staff: "rail", client: "topNav" };

interface ScreenInsetsProps {
  readonly audience: Audience | null;
  /** What the navigation over the screens takes: the menu's width, the bar's height. */
  readonly navRoom: number;
  readonly children: ReactNode;
}

/**
 * The navigation lies over the screens, whose content keeps clear of it: the menu's width is the
 * screens' left inset, the bar's height their top one; each already holds the device's inset on that
 * side. Always rendered, so the stack keeps its place in the tree (and its screens their state) when
 * the chrome comes and goes.
 */
function ScreenInsets({ audience, navRoom, children }: ScreenInsetsProps) {
  const insets = useSafeAreaInsets();
  const value = useMemo<EdgeInsets>(
    () => ({
      ...insets,
      left: audience === "staff" ? navRoom : insets.left,
      top: audience === "client" ? navRoom : insets.top,
    }),
    [insets, audience, navRoom],
  );
  return <SafeAreaInsetsContext.Provider value={value}>{children}</SafeAreaInsetsContext.Provider>;
}

/**
 * Who the window draws its navigation for: from `/me` once it answers; before that, the frame of the one
 * audience whose routes hold the path, so the bar or the rail is there from the first paint and the
 * screens never shift when `/me` arrives. None on a phone, without a session, or where it fails. A phone
 * asks nothing here, and has the answer its own bar asked for.
 */
function useChromeAudience(hasSession: boolean, pathname: string, isWide: boolean) {
  const asks = hasSession && isWide && isAudienceRoute(pathname);
  const { data: me, isPending } = useMe({ enabled: asks });
  if (!isWide) return { audience: null, me };
  if (me) return { audience: chromeAudience(pathname, me.principal.type), me };
  return { audience: asks && isPending ? routeAudience(pathname) : null, me };
}

/** Which navigation that is. */
function navOf(audience: Audience | null, menu: TeamMenu | null, isWhole: boolean): Nav | null {
  if (audience === null) return null;
  if (audience === "client") return "bar";
  if (menu) return menu.shape === "list" ? "placesAndPages" : "places";
  return isWhole ? "whole" : "folded";
}

/** The room the navigation takes, measured once drawn and estimated from the tokens before. */
function useNavRoom(nav: Nav | null) {
  const insets = useSafeAreaInsets();
  const [measured, setMeasured] = useState<{ nav: Nav; room: number } | null>(null);
  const onLayout = useCallback(
    (event: LayoutChangeEvent) => {
      if (!nav) return;
      const { width, height } = event.nativeEvent.layout;
      setMeasured({ nav, room: nav === "bar" ? height : width });
    },
    [nav],
  );
  if (nav === null) return { room: 0, onLayout };
  const estimate = ROOM[nav] + (nav === "bar" ? insets.top : insets.left);
  return { room: measured?.nav === nav ? measured.room : estimate, onLayout };
}

interface StaffNavProps {
  readonly me: MeResponse | undefined;
  readonly pathname: string;
  readonly look: TeamLook | null;
  readonly menu: TeamMenu | null;
}

/** The team's menu: the new one for whoever it is switched on for, else the one there was. */
function StaffNav({ me, pathname, look, menu }: StaffNavProps) {
  const { isRailExpanded } = useWindowClass();
  if (look && menu) return <TeamNav look={look} menu={menu} />;
  return <StaffRail me={me} pathname={pathname} collapsed={!isRailExpanded} />;
}

/**
 * The navigation around the screens on windows 768 and wider (docs/design/festival-night.md §8):
 * staff get the rail along the left (collapsed below 1200), or the team's new menu where it is switched on
 * (`TeamNav`, whose second step may lie over the pages: `PagesFrame`), clients the portal's top navigation. Only
 * signed in, on the routes of the person's audience; never on sign-in, the gallery or the entry
 * redirect. Phones get the tab bar instead (`AppTabBar`). The navigation lies over the screens
 * (`ScreenInsets` keeps their content clear of it) and names its frame to them, so `Screen`'s `wide`
 * and `split` pages take the boards' gutters. Colours come from classes, so the web export decides
 * none in JavaScript before hydration.
 *
 * `/me` is asked only where the chrome can draw: with a session, on a window 768 or wider, on a
 * workspace or portal route. The chrome stays mounted on sign-in, where the question could only be
 * refused (the entry route sends a person there with a refused token still held), and refused again
 * on every window focus; on a phone, the gallery or the entry redirect the answer would go unused.
 * Signing in or out renders the chrome again (`useIsSignedIn`), and so does each navigation.
 *
 *   <AppChrome><Stack screenOptions={…} /></AppChrome>
 */
export function AppChrome({ children }: { readonly children: ReactNode }) {
  const hasSession = useIsSignedIn();
  const pathname = usePathname();
  const { isWide, isRailExpanded } = useWindowClass();
  const { audience, me } = useChromeAudience(hasSession, pathname, isWide);
  const look = useTeamLook(hasSession ? me : undefined);
  const menu = useMemo(() => look && teamMenuAt(look.me, pathname, look), [look, pathname]);
  const nav = useNavRoom(navOf(audience, menu, isRailExpanded));
  return (
    <View className="flex-1 bg-surface">
      {hasSession ? <ClientChatPresence pathname={pathname} /> : null}
      {hasSession ? <OwnSideGuard pathname={pathname} /> : null}
      {/* Before the screens, so the Tab key and a screen reader meet the menu first, and over them by its
          layer. Each `null` keeps the stack's own place in the tree, and its screens their state. */}
      {audience === "staff" ? (
        <View
          className="absolute bottom-0 left-0 top-0 z-raised"
          onLayout={nav.onLayout}
          testID={NAV_TEST_ID}
        >
          <StaffNav me={me} pathname={pathname} look={look} menu={menu} />
        </View>
      ) : null}
      {audience === "client" ? (
        <View
          className="absolute left-0 right-0 top-0 z-raised"
          onLayout={nav.onLayout}
          testID={NAV_TEST_ID}
        >
          <ClientTopNav me={me} pathname={pathname} />
        </View>
      ) : null}
      <ScreenFrameProvider frame={audience ? FRAME[audience] : "none"}>
        <ScreenInsets audience={audience} navRoom={nav.room}>
          <TeamLookContext value={look}>{children}</TeamLookContext>
        </ScreenInsets>
      </ScreenFrameProvider>
    </View>
  );
}
