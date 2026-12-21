import { Pressable, View } from "react-native";

import { Badge } from "../badge";
import { Icon, type IconName } from "../icon";
import { Text } from "../text";
import {
  navRailCollapsedBadgeStyles,
  navRailItemStyles,
  navRailPageStyles,
  navRailToggleStyles,
} from "./nav-rail.styles";

export interface NavRailItem {
  /** Stable identity, handed back to `onSelect`. */
  readonly key: string;
  readonly label: string;
  /** Always given: the collapsed rail shows icons only. */
  readonly icon: IconName;
  /** A needs-you count in a gold Badge ("Approvals 2"); keep gold for what needs the person. */
  readonly badge?: number | undefined;
  /** A quiet total at the end of the row ("Hotels 200"); hidden when collapsed. */
  readonly count?: number | undefined;
  /** The area's own pages, listed under it while it is open and the menu is wide. */
  readonly pages?: ReadonlyArray<NavRailPage> | undefined;
  /** A line above this area: what waits on AMPM comes first, the rest after it. */
  readonly startsGroup?: boolean | undefined;
}

export interface NavRailPage {
  /** Handed back to `onSelectPage`. */
  readonly key: string;
  readonly label: string;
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
  className,
}: {
  count: number | undefined;
  active: boolean;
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
      <Badge count={count} size="md" tone={active ? "active" : "brand"} />
    </View>
  );
}

function CollapsedIcon({ item, active }: { item: NavRailItem; active: boolean }) {
  return (
    <View className="relative">
      <Icon name={item.icon} tone={active ? "onHighlight" : "primary"} />
      {/* Absolute: the count rides the icon's corner inside the 44 circle. */}
      {hasBadge(item) ? (
        <DrawnBadge count={item.badge} active={active} className={navRailCollapsedBadgeStyles} />
      ) : null}
    </View>
  );
}

function ExpandedContent({ item, active }: { item: NavRailItem; active: boolean }) {
  return (
    <>
      <Icon name={item.icon} tone={active ? "onHighlight" : "primary"} />
      <Text
        weight="bold"
        tone={active ? "onHighlight" : "primary"}
        numberOfLines={2}
        className="flex-1 leading-5"
      >
        {item.label}
      </Text>
      {item.count !== undefined ? (
        <Text
          variant="data"
          weight="semibold"
          tone={active ? "onHighlight" : "muted"}
          className="text-md"
        >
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
 * One area of the NavRail: a button read as its label plus any count, the current one marked for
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
      accessibilityRole="button"
      accessibilityLabel={spoken}
      accessibilityState={{ selected: active }}
      {...(active ? { "aria-current": "page" as const } : {})}
      onPress={() => onSelect(item.key)}
      className={navRailItemStyles({ active, collapsed })}
      testID={testID}
    >
      {collapsed ? (
        <CollapsedIcon item={item} active={active} />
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
  readonly testID: string | undefined;
}

/** A page of the open area, under it: "Client accounts" under Leads and clients. */
export function NavRailPageLink({ page, active, onSelect, testID }: NavRailPageLinkProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={page.label}
      accessibilityState={{ selected: active }}
      {...(active ? { "aria-current": "page" as const } : {})}
      onPress={() => onSelect(page.key)}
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
 * Collapses the rail to icons or expands it again; says which, and whether the rail is expanded
 * (aria-expanded, which React Native maps to the native state and react-native-web writes).
 */
export function NavRailToggle({ collapsed, label, onPress, testID }: NavRailToggleProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-expanded={!collapsed}
      onPress={onPress}
      className={navRailToggleStyles({ collapsed })}
      testID={testID}
    >
      <Icon name={collapsed ? "chevron-right" : "chevron-left"} size="md" tone="muted" />
    </Pressable>
  );
}
