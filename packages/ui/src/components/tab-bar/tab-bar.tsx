import { View, type ViewProps } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { spacingPx } from "@ampm/tokens";

import { uiCopy } from "../../copy";
import { useArrowKeys } from "../../hooks/use-arrow-keys";
import { cn } from "../../lib/cn";
import { TabBarTab, type TabBarItem } from "./tab-bar-item";
import { tabBarStyles } from "./tab-bar.styles";

/** More than this and the labels touch on a 390 phone; the rest go behind "More". */
export const MAX_TABS = 5;

/** The room under the tabs without a home indicator, and how far the tabs may sit into its inset. */
const FOOT = spacingPx["2"];
const INTO_INSET = spacingPx["2.5"];

export interface TabBarProps extends Omit<ViewProps, "children"> {
  /** At most five; the app puts the rest behind "More". */
  readonly items: ReadonlyArray<TabBarItem>;
  /** The key of the tab whose screen is showing. */
  readonly activeKey: string;
  /** Called with the pressed tab's key, locked tabs included; the app navigates. */
  readonly onSelect: (key: string) => void;
  /** Names the tab list for screen readers; defaults to "Main navigation". */
  readonly accessibilityLabel?: string | undefined;
  /** `true` (default): docked over the bottom of the screen. `false`: a block in the layout (a story). */
  readonly docked?: boolean | undefined;
  /** The word added to a locked tab's spoken label; defaults to "Locked". */
  readonly lockedLabel?: string | undefined;
  /** What a count sounds like after the tab's label; defaults to "2 waiting". */
  readonly badgeLabel?: ((count: number) => string) | undefined;
  readonly className?: string;
}

function spokenLabel(
  item: TabBarItem,
  lockedLabel: string,
  badgeLabel: (count: number) => string,
): string {
  const parts = [item.label];
  if (item.locked) parts.push(lockedLabel);
  else if (item.badge !== undefined && item.badge > 0) parts.push(badgeLabel(item.badge));
  return parts.join(", ");
}

/**
 * The phone's tab bar, for the client app (Home, Hotels, Enquiries, Wedding, More) and the team app
 * (their first four areas and More). Presentational: it shows `activeKey` and reports presses; the app
 * owns navigation. Every tab has an icon and a label; the open one sits in a peacock pill, a locked one
 * shows a lock and stays pressable, and counts are gold.
 *
 *   <TabBar
 *     activeKey="home"
 *     onSelect={(key) => router.navigate(TAB_ROUTES[key])}
 *     items={[
 *       { key: "home", label: "Home", icon: "home" },
 *       { key: "hotels", label: "Hotels", icon: "hotel" },
 *       { key: "enquiries", label: "Enquiries", icon: "clipboard", badge: toAnswer },
 *       { key: "wedding", label: "Wedding", icon: "heart", locked: !appointed },
 *       { key: "more", label: "More", icon: "menu" },
 *     ]}
 *   />
 */
export function TabBar({
  items,
  activeKey,
  onSelect,
  accessibilityLabel = uiCopy.tabBar.label,
  docked = true,
  lockedLabel = uiCopy.tabBar.locked,
  badgeLabel = uiCopy.tabBar.badge,
  className,
  style,
  testID,
  ...rest
}: TabBarProps) {
  const insets = useSafeAreaInsets();
  const arrowKeys = useArrowKeys("tab");
  const foot = docked ? Math.max(FOOT, insets.bottom - INTO_INSET) : FOOT;
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      className={cn(tabBarStyles({ docked }), className)}
      style={[{ paddingBottom: foot }, style]}
      testID={testID}
      {...arrowKeys}
      {...rest}
    >
      {items.slice(0, MAX_TABS).map((item) => (
        <TabBarTab
          key={item.key}
          item={item}
          active={item.key === activeKey}
          spoken={spokenLabel(item, lockedLabel, badgeLabel)}
          onSelect={onSelect}
          testID={testID ? `${testID}-${item.key}` : undefined}
        />
      ))}
    </View>
  );
}
