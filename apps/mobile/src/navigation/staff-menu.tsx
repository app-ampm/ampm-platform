import type { Href } from "expo-router";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { MeResponse } from "@ampm/core";
import { NavRail, Text, Wordmark, type NavRailItem } from "@ampm/ui";

import { ADMIN_CONSOLE } from "./staff-area-list";
import type { StaffArea, StaffAreaKey } from "./staff-area.types";
import { hasAdminConsole, staffAreasFor } from "./staff-areas";
import { activeStaffArea, activeStaffPage } from "./staff-routes";
import { StaffRailPerson } from "./staff-rail-person";
import { useAreaNavigation } from "./use-area-navigation";
import { useStaffWaiting } from "./use-staff-waiting";
import { useUnreadNoticeCount } from "./use-unread-notices";

export interface StaffMenuProps {
  /** Not there yet while `/me` loads: the menu's frame is drawn, its areas and person once it answers. */
  readonly me: MeResponse | undefined;
  readonly pathname: string;
  /** Icons with short names: windows from 768 to 1199. */
  readonly collapsed: boolean;
  /** Opens the whole menu from the folded one, or closes it. */
  readonly onToggle?: (() => void) | undefined;
  /** Called once a page is chosen, for a menu that lies over the page. */
  readonly onChosen?: (() => void) | undefined;
  readonly testID: string;
}

/** Where people wait on AMPM: above the menu's line. */
const WAITING_AREAS: ReadonlySet<StaffAreaKey> = new Set(["home", "chat", "enquiries"]);

/** Settings goes by its own name here: "More" is what a phone calls it, where it holds the rest too. */
const shortName = ({ key, label, tabLabel }: StaffArea) => (key === "settings" ? label : tabLabel);

/** The areas of the menu with their counts: gold for people waiting, plain for the person's own notices. */
function menuItems(
  areas: readonly StaffArea[],
  waiting: Readonly<Partial<Record<StaffAreaKey, number>>>,
  unread: number,
  { me, collapsed }: Pick<StaffMenuProps, "me" | "collapsed">,
): NavRailItem[] {
  const firstOther = areas.find((area) => !WAITING_AREAS.has(area.key))?.key;
  return areas.map((area) => ({
    key: area.key,
    label: area.label,
    shortLabel: shortName(area),
    icon: area.icon,
    href: me ? areaHref(area, me, collapsed) : area.href,
    startsGroup: area.key === firstOther,
    badge: waiting[area.key],
    ...(area.key === "settings" && unread > 0 ? { count: unread } : {}),
    pages: area.pages?.map((page) => ({ key: page.href, label: page.label, href: page.href })),
  }));
}

/**
 * Where an area's row goes. The folded menu lists no pages, so its Settings opens the list of them for
 * whoever runs the platform; anything else opens its own first page.
 */
function areaHref(area: StaffArea, me: MeResponse, collapsed: boolean): Href {
  return area.key === "settings" && collapsed && hasAdminConsole(me) ? ADMIN_CONSOLE : area.href;
}

interface MenuMoves {
  readonly openArea: (key: string) => void;
  /** By the page's key, which is its address. */
  readonly openPageOf: (key: string) => void;
  readonly openPage: (href: Href) => void;
}

/** What pressing an area, or a page of one, does: it opens, and a menu over the page closes. */
function useMenuMoves(
  areas: readonly StaffArea[],
  { me, collapsed, onChosen }: Pick<StaffMenuProps, "me" | "collapsed" | "onChosen">,
): MenuMoves {
  const { open } = useAreaNavigation();
  const openPage = (href: Href) => {
    open(href);
    onChosen?.();
  };
  const openArea = (key: string) => {
    const area = areas.find((candidate) => candidate.key === key);
    if (!area || !me) return;
    // An area with pages of its own lists them once open: a menu over the page stays, to choose one.
    const hasPages = !collapsed && (area.pages?.length ?? 0) > 1;
    if (hasPages) open(area.href);
    else openPage(areaHref(area, me, collapsed));
  };
  const openPageOf = (key: string) => {
    const page = areas.flatMap((area) => area.pages ?? []).find(({ href }) => href === key);
    if (page) openPage(page.href);
  };
  return { openArea, openPageOf, openPage };
}

/**
 * The admin workspace's menu (docs/design/festival-night.md §8): the wordmark, the areas the person's
 * roles grant (packages/policy; the server still refuses the rest) with what is waiting on AMPM first,
 * the open area's own pages under it, and the person with sign-out at the foot. It runs the window's
 * height, clear of the status bar, the home indicator and a landscape notch. `StaffRail` draws it at
 * the window's left, folded or whole, and whole again over the page.
 */
export function StaffMenu(props: StaffMenuProps) {
  const { me, pathname, collapsed, onToggle, testID } = props;
  const insets = useSafeAreaInsets();
  const waiting = useStaffWaiting(me);
  const unread = useUnreadNoticeCount();
  const areas = me ? staffAreasFor(me) : [];
  const moves = useMenuMoves(areas, props);
  return (
    <View
      className="on-night flex-1 bg-surface-elevated"
      style={{ paddingTop: insets.top, paddingBottom: insets.bottom, paddingLeft: insets.left }}
    >
      <NavRail
        items={menuItems(areas, waiting, unread, props)}
        activeKey={activeStaffArea(pathname)?.key ?? ""}
        onSelect={moves.openArea}
        activePageKey={activeStaffPage(pathname)}
        onSelectPage={moves.openPageOf}
        collapsed={collapsed}
        onToggleCollapsed={onToggle}
        header={
          collapsed ? (
            <Text variant="wordmark" accessibilityLabel="AMPMverse">
              A
            </Text>
          ) : (
            <Wordmark />
          )
        }
        footer={
          me ? (
            <StaffRailPerson
              me={me}
              collapsed={collapsed}
              account={{ href: "/account", onPress: () => moves.openPage("/account") }}
            />
          ) : null
        }
        className="flex-1"
        testID={testID}
      />
    </View>
  );
}
