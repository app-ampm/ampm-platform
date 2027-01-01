import { Pressable, View, type LayoutChangeEvent } from "react-native";

import { pagePress, type PageHref } from "../link/page-press";
import { Badge, type BadgeSize } from "../badge";
import { Icon, type IconName } from "../icon";
import { Text } from "../text";
import {
  navRailCollapsedBadgeStyles,
  navRailCollapsedPillStyles,
  navRailItemStyles,
  navRailPageStyles,
  navRailToggleStyles,
} from "./nav-rail.styles";

export interface NavRailItem {
  /** Stable identity, handed back to `onSelect`. */
  readonly key: string;
  readonly label: string;
  /** The area's address, which makes it a real link in a browser; `onSelect` still opens it. */
  readonly href?: PageHref | undefined;
  /** The name under the icon while the rail is folded: one short word, as a phone's tab has it. */
  readonly shortLabel?: string | undefined;
  readonly icon: IconName;
  /** A needs-you count in a gold Badge ("Approvals 2"); keep gold for what needs the person. */
  readonly badge?: number | undefined;
  /** A quiet total at the end of the row ("Hotels 200"); hidden when collapsed. */
  readonly count?: number | undefined;
  /** The area's own pages, listed under it while it is open and the menu is wide. */
  readonly pages?: ReadonlyArray<NavRailPage> | undefined;
  /** A line above this area: what waits on AMPM comes first, the rest after it. */
  readonly startsGroup?: boolean | undefined;
  /** At the foot of the menu, over the person: Settings, in the team's narrow menu. */
  readonly isAtFoot?: boolean | undefined;
}

export interface NavRailPage {
  /** Handed back to `onSelectPage`. */
  readonly key: string;
  readonly label: string;
  /** The page's address, as an area's. */
  readonly href?: PageHref | undefined;
}

export interface NavRailEntryProps {
  readonly item: NavRailItem;
  readonly active: boolean;
  readonly collapsed: boolean;
  readonly spoken: string;
  readonly onSelect: (key: string) => void;
  readonly testID: string | undefined;
}

function hasBadge(item: NavRailItem): boolean {
  return item.badge !== undefined && item.badge > 0;
}

/** The Badge for the eye only: the item's spoken label already says the count. */
function DrawnBadge({
  count,
  active,
  size = "md",
  className,
}: {
  count: number | undefined;
  active: boolean;
  size?: BadgeSize;
  className: string;
}) {
  return (
    <View
      className={className}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
    >
      <Badge count={count} size={size} tone={active ? "active" : "brand"} />
    </View>
  );
}

/** The folded rail's entry: the icon in its pill with the short name under it, as a phone's tab. */
function CollapsedContent({ item, active }: { item: NavRailItem; active: boolean }) {
  return (
    <>
      <View className={navRailCollapsedPillStyles({ active })} collapsable={false}>
        <Icon name={item.icon} tone={active ? "accent" : "body"} />
        {/* Absolute: the count rides the icon's corner. */}
        {hasBadge(item) ? (
          <DrawnBadge
            count={item.badge}
            active={false}
            size="sm"
            className={navRailCollapsedBadgeStyles}
          />
        ) : null}
      </View>
      <Text
        weight={active ? "extrabold" : "semibold"}
        tone={active ? "primary" : "body"}
        numberOfLines={1}
        // The rail's width is fixed: its names scale with the system text size, but only so far.
        maxFontSizeMultiplier={1.3}
        className="text-2xs lg:text-2xs"
      >
        {item.shortLabel ?? item.label}
      </Text>
    </>
  );
}

function ExpandedContent({ item, active }: { item: NavRailItem; active: boolean }) {
  return (
    <>
      <Icon name={item.icon} tone={active ? "accent" : "body"} />
      <Text
        weight="bold"
        tone={active ? "primary" : "body"}
        numberOfLines={2}
        className="flex-1 leading-5"
      >
        {item.label}
      </Text>
      {item.count !== undefined ? (
        <Text variant="data" weight="semibold" tone="muted" className="text-md">
          {String(item.count)}
        </Text>
      ) : null}
      {hasBadge(item) ? (
        <DrawnBadge count={item.badge} active={active} className="self-center" />
      ) : null}
    </>
  );
}

/**
 * One area of the NavRail: a link, or a button without an address, read as its label plus any count, the current one marked for
 * screen readers (selected on iOS and Android; aria-current="page" on the web, where
 * react-native-web drops accessibilityState and navigation marks the current item that way). The
 * Badge and count inside are drawn for the eye; the spoken label carries them. Internal to the NavRail.
 */
export function NavRailEntry({
  item,
  active,
  collapsed,
  spoken,
  onSelect,
  testID,
}: NavRailEntryProps) {
  return (
    <Pressable
      {...pagePress({ href: item.href, onPress: () => onSelect(item.key) })}
      accessibilityLabel={spoken}
      accessibilityState={{ selected: active }}
      {...(active ? { "aria-current": "page" as const } : {})}
      className={navRailItemStyles({ active, collapsed })}
      testID={testID}
    >
      {collapsed ? (
        <CollapsedContent item={item} active={active} />
      ) : (
        <ExpandedContent item={item} active={active} />
      )}
    </Pressable>
  );
}

export interface NavRailPageLinkProps {
  readonly page: NavRailPage;
  readonly active: boolean;
  readonly onSelect: (key: string) => void;
  readonly onLayout?: ((event: LayoutChangeEvent) => void) | undefined;
  readonly testID: string | undefined;
}

/** A page of the open area, under it: "Client accounts" under Leads and clients. */
export function NavRailPageLink({
  page,
  active,
  onSelect,
  onLayout,
  testID,
}: NavRailPageLinkProps) {
  return (
    <Pressable
      {...pagePress({ href: page.href, onPress: () => onSelect(page.key) })}
      accessibilityLabel={page.label}
      accessibilityState={{ selected: active }}
      {...(active ? { "aria-current": "page" as const } : {})}
      onLayout={onLayout}
      className={navRailPageStyles}
      testID={testID}
    >
      <Text
        weight={active ? "extrabold" : "semibold"}
        tone={active ? "primary" : "muted"}
        numberOfLines={1}
        className="flex-1 text-md"
      >
        {page.label}
      </Text>
    </Pressable>
  );
}

export interface NavRailToggleProps {
  readonly collapsed: boolean;
  readonly label: string;
  readonly onPress: () => void;
  readonly testID: string | undefined;
}

/**
 * Opens the whole menu from the folded rail, or closes it again; says which, and whether the menu is
 * open (aria-expanded, which React Native maps to the native state and react-native-web writes).
 */
export function NavRailToggle({ collapsed, label, onPress, testID }: NavRailToggleProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-expanded={!collapsed}
      onPress={onPress}
      className={navRailToggleStyles}
      testID={testID}
    >
      <Icon name={collapsed ? "menu" : "x"} />
    </Pressable>
  );
}
