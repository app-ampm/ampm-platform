import type { ReactNode } from "react";
import { View, type ViewProps } from "react-native";

import { uiCopy } from "../../copy";
import { cn } from "../../lib/cn";
import { NavRailToggle, type NavRailItem } from "./nav-rail-item";
import { NavRailFoot, NavRailList } from "./nav-rail-list";
import {
  navRailFooterStyles,
  navRailHeaderStyles,
  navRailStyles,
  type NavRailTone,
} from "./nav-rail.styles";

export interface NavRailProps extends Omit<ViewProps, "children"> {
  /** The areas the person's role grants (packages/policy decides; the server still refuses the rest). */
  readonly items: ReadonlyArray<NavRailItem>;
  /** The key of the area whose screen is showing. */
  readonly activeKey: string;
  /** Called with the pressed area's key; the app navigates. */
  readonly onSelect: (key: string) => void;
  /** The key of the page showing inside the open area, when that area lists its pages. */
  readonly activePageKey?: string | undefined;
  /** Called with the pressed page's key. */
  readonly onSelectPage?: ((key: string) => void) | undefined;
  /** Above the areas: the AMPM wordmark (pass a compact mark when collapsed). */
  readonly header?: ReactNode;
  /** Below the areas: the signed-in person and sign-out. */
  readonly footer?: ReactNode;
  /**
   * 80 wide, each icon with its short name: the admin workspace between 768 and 1199 (the app decides,
   * from useBreakpoint). The areas' own pages are not listed, so give it `onToggleCollapsed` too.
   */
  readonly collapsed?: boolean | undefined;
  /** Shows the button by the wordmark that opens the whole menu, or closes it; called when pressed. */
  readonly onToggleCollapsed?: (() => void) | undefined;
  /** `card` (default) beside night pages, `surface` for midnight itself beside the team's light ones. */
  readonly tone?: NavRailTone | undefined;
  /** Names the navigation landmark; defaults to "Workspace navigation". */
  readonly accessibilityLabel?: string | undefined;
  /** The toggle's spoken labels; default "Close the menu" and "Open the menu". */
  readonly collapseLabel?: string | undefined;
  readonly expandLabel?: string | undefined;
  /** What a count sounds like after the area's label; defaults to "2 waiting". */
  readonly badgeLabel?: ((count: number) => string) | undefined;
  readonly className?: string;
}

function part(testID: string | undefined, name: string): string | undefined {
  return testID ? `${testID}-${name}` : undefined;
}

/**
 * The admin workspace's menu down the left: a night card 268 wide, the wordmark on top, one row per area
 * (the open one peacock, with its own pages under it), and the signed-in person at the foot. Presentational: the
 * app passes the areas the role grants and navigates in `onSelect`. Collapsed it is a column of icons with
 * short names; the full labels stay as each button's spoken name.
 *
 *   <NavRail
 *     header={<Text variant="wordmark">AMPM</Text>}
 *     items={[
 *       { key: "home", label: "Home", icon: "home" },
 *       { key: "chat", label: "Inbox", icon: "messages", badge: 4 },
 *       { key: "leads", label: "Leads and clients", icon: "contact", startsGroup: true, pages: [
 *         { key: "/leads", label: "Leads" }, { key: "/leads/accounts", label: "Client accounts" },
 *       ] },
 *     ]}
 *     activeKey="home"
 *     onSelect={(key) => router.navigate(AREA_ROUTES[key])}
 *     collapsed={!isDesktop}
 *     footer={<SignedInPerson … />}
 *   />
 */
export function NavRail({
  items,
  activeKey,
  onSelect,
  activePageKey,
  onSelectPage,
  header,
  footer,
  collapsed = false,
  onToggleCollapsed,
  tone,
  accessibilityLabel = uiCopy.navRail.label,
  collapseLabel = uiCopy.navRail.collapse,
  expandLabel = uiCopy.navRail.expand,
  badgeLabel = uiCopy.navRail.badge,
  className,
  testID,
  ...rest
}: NavRailProps) {
  const list = { activeKey, onSelect, activePageKey, onSelectPage, collapsed, badgeLabel, testID };
  return (
    <View
      role="navigation"
      accessibilityLabel={accessibilityLabel}
      className={cn(navRailStyles({ collapsed, tone }), className)}
      testID={testID}
      {...rest}
    >
      {header || onToggleCollapsed ? (
        <View className={navRailHeaderStyles({ collapsed })}>
          {header}
          {onToggleCollapsed ? (
            <NavRailToggle
              collapsed={collapsed}
              label={collapsed ? expandLabel : collapseLabel}
              onPress={onToggleCollapsed}
              testID={part(testID, "toggle")}
            />
          ) : null}
        </View>
      ) : null}
      <NavRailList {...list} items={items} tone={tone} />
      <NavRailFoot {...list} items={items} />
      {footer ? <View className={navRailFooterStyles({ collapsed })}>{footer}</View> : null}
    </View>
  );
}
