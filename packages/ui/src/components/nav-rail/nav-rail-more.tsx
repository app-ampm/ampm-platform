import { View } from "react-native";

import { uiCopy } from "../../copy";
import { cn } from "../../lib/cn";
import { Button } from "../button";
import type { StripEdges } from "../segmented-control/use-scroll-strip";
import { navRailMoreStyles } from "./nav-rail.styles";

export interface NavRailMoreProps {
  /** The ends of the list that hide rows: an arrow stands at each. */
  readonly edges: StripEdges;
  /** Moves the list most of its own height along: 1 down, -1 back up. */
  readonly onPage: (direction: 1 | -1) => void;
  /** The colour of the list it stands on, where that is not the rail's. */
  readonly className?: string | undefined;
  readonly testID: string | undefined;
}

const DIRECTION = { start: -1, end: 1 } as const;

/**
 * The arrows of a menu longer than the window: they show there is more, and move the list for a mouse
 * with no wheel. Hidden from screen readers and skipped by the keyboard, which reach every row
 * themselves and bring it into view. Internal to the NavRail and the list of a place's pages.
 */
export function NavRailMore({ edges, onPage, className, testID }: NavRailMoreProps) {
  return (["start", "end"] as const).map((side) =>
    edges[side] ? (
      <View
        key={side}
        className={cn(navRailMoreStyles({ side }), className)}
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
