import { View } from "react-native";

import { uiCopy } from "../../copy";
import { Button } from "../button";
import type { StripEdges } from "../segmented-control/use-scroll-strip";
import { navRailMoreStyles, type NavRailTone } from "./nav-rail.styles";

export interface NavRailMoreProps {
  /** The ends of the list that hide rows: an arrow stands at each. */
  readonly edges: StripEdges;
  /** Moves the list most of its own height along: 1 down, -1 back up. */
  readonly onPage: (direction: 1 | -1) => void;
  /** What the list it stands on is filled with. */
  readonly tone?: NavRailTone | undefined;
  readonly testID: string | undefined;
}

const DIRECTION = { start: -1, end: 1 } as const;

/**
 * The arrows of a menu longer than the window: they show there is more, and move the list for a mouse
 * with no wheel. Hidden from screen readers and skipped by the keyboard, which reach every row
 * themselves and bring it into view. Internal to the NavRail and the list of a place's pages.
 */
export function NavRailMore({ edges, onPage, tone, testID }: NavRailMoreProps) {
  return (["start", "end"] as const).map((side) =>
    edges[side] ? (
      <View
        key={side}
        className={navRailMoreStyles({ side, tone })}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        aria-hidden
      >
        <Button
          variant="ghost"
          size="sm"
          icon={side === "end" ? "chevron-down" : "chevron-up"}
          accessibilityLabel={uiCopy.navRail.more[side]}
          tabIndex={-1}
          onPress={() => onPage(DIRECTION[side])}
          className="self-center"
          testID={testID ? `${testID}-more-${side}` : undefined}
        />
      </View>
    ) : null,
  );
}
