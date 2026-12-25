import { View } from "react-native";

import { uiCopy } from "../../copy";
import { Badge } from "../badge";
import { Text } from "../text";
import type { PageMenuItem } from "./page-menu.types";

/** What a page says to a screen reader: its name, then what waits there. */
export function spokenPage({ label, badge = 0, count = 0 }: PageMenuItem): string {
  return [
    label,
    ...(count > 0 ? [String(count)] : []),
    ...(badge > 0 ? [uiCopy.navRail.badge(badge)] : []),
  ].join(", ");
}

interface PageCountsProps {
  readonly page: PageMenuItem;
  /** On the peacock pill, whose ink is midnight. */
  readonly isOnHighlight?: boolean | undefined;
}

/** A page's counts, for the eye only: the page's spoken name says them. Internal to the page menu. */
export function PageCounts({ page, isOnHighlight = false }: PageCountsProps) {
  const { badge = 0, count = 0 } = page;
  if (badge <= 0 && count <= 0) return null;
  return (
    <View
      className="flex-row items-center gap-2"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
    >
      {count > 0 ? (
        <Text variant="data" tone={isOnHighlight ? "onHighlight" : "muted"} className="text-md">
          {String(count)}
        </Text>
      ) : null}
      <Badge count={badge} size="md" tone={isOnHighlight ? "active" : "brand"} />
    </View>
  );
}
