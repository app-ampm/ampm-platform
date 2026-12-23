import { Pressable, View } from "react-native";

import { cn } from "../../lib/cn";
import { pagePress, type PageHref } from "../link/page-press";
import { spacePress } from "../../lib/space-press";
import { Badge } from "../badge";
import { Icon, type IconName } from "../icon";
import { Text } from "../text";
import {
  tabBarBadgeStyles,
  tabBarItemStyles,
  tabBarLabelTone,
  tabBarLockedText,
  tabBarPillStyles,
  type TabBarItemState,
} from "./tab-bar.styles";

export interface TabBarItem {
  /** Stable identity, handed back to `onSelect`. */
  readonly key: string;
  readonly label: string;
  readonly icon: IconName;
  /** The tab's address, which makes it a real link in a browser; `onSelect` still opens it. */
  readonly href?: PageHref | undefined;
  /**
   * Shown but not open yet (Wedding until AMPM is appointed): quieter, with a lock.
   * Still pressable, so the app can open the page that explains it; screen readers hear "locked".
   */
  readonly locked?: boolean | undefined;
  /** A needs-you count, drawn as a gold Badge on the tab's icon ("Approvals 2"). */
  readonly badge?: number | undefined;
}

export interface TabBarTabProps {
  readonly item: TabBarItem;
  readonly active: boolean;
  readonly spoken: string;
  readonly onSelect: (key: string) => void;
  readonly testID: string | undefined;
}

function stateOf(item: TabBarItem, active: boolean): TabBarItemState {
  if (active) return "active";
  return item.locked ? "locked" : "inactive";
}

function TabIcon({ item, state }: { readonly item: TabBarItem; readonly state: TabBarItemState }) {
  return (
    <Icon
      name={item.locked ? "lock" : item.icon}
      tone={state === "active" ? "onHighlight" : tabBarLabelTone[state]}
      className={cn(state === "locked" && tabBarLockedText)}
    />
  );
}

/** The count for the eye only: the tab's spoken label already carries it. */
function TabCount({ count }: { readonly count: number }) {
  return (
    <View
      className={tabBarBadgeStyles}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
    >
      <Badge count={count} />
    </View>
  );
}

/**
 * One tab of the TabBar: role tab with its selected state, the icon in its pill and the label under it.
 * The state is aria-selected, which React Native maps to the native state and react-native-web writes
 * for the browser (it drops accessibilityState); Space selects on the web as Enter does. Internal to the
 * TabBar.
 */
export function TabBarTab({ item, active, spoken, onSelect, testID }: TabBarTabProps) {
  const state = stateOf(item, active);
  const count = !item.locked && item.badge !== undefined ? item.badge : 0;
  const select = () => onSelect(item.key);
  return (
    <Pressable
      {...pagePress({ href: item.href, onPress: select })}
      accessibilityRole="tab"
      accessibilityLabel={spoken}
      aria-selected={active}
      {...spacePress(select)}
      className={cn("group", tabBarItemStyles)}
      testID={testID}
    >
      {/* Never collapsed: Android makes a view of a round shape only once it has a colour, and then
          forgets the round, so a tab opened on a bar that stays would stand on a square. */}
      <View className={tabBarPillStyles({ state })} collapsable={false}>
        <TabIcon item={item} state={state} />
        {count > 0 ? <TabCount count={count} /> : null}
      </View>
      <Text
        weight={active ? "extrabold" : "semibold"}
        tone={tabBarLabelTone[state]}
        className={cn("text-2xs lg:text-2xs", state === "locked" && tabBarLockedText)}
        numberOfLines={1}
        // Tab labels share a fixed bar: they scale with the system text size, but only so far.
        maxFontSizeMultiplier={1.3}
      >
        {item.label}
      </Text>
    </Pressable>
  );
}
