import { View } from "react-native";

import { uiCopy } from "../../copy";
import { Button } from "../button";
import {
  stripArrowButtonStyles,
  stripArrowGroundStyles,
  stripArrowStyles,
  type SegmentedControlVariant,
} from "./segmented-control.styles";
import { StripFade } from "./strip-fade";
import type { StripEdges } from "./use-scroll-strip";

interface StripArrowProps {
  /** The end of the strip it stands at. */
  readonly side: keyof StripEdges;
  readonly variant: SegmentedControlVariant;
  readonly onPress: () => void;
  readonly testID: string | undefined;
}

function StripArrow({ side, variant, onPress, testID }: StripArrowProps) {
  return (
    <View
      className={stripArrowStyles({ side })}
      pointerEvents="box-none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
    >
      {variant === "pill" ? null : <StripFade side={side} />}
      <View className={stripArrowGroundStyles({ variant })} pointerEvents="box-none">
        <Button
          variant="secondary"
          size="sm"
          icon={side === "end" ? "chevron-right" : "chevron-left"}
          accessibilityLabel={uiCopy.segmentedControl.arrow[side]}
          tabIndex={-1}
          className={stripArrowButtonStyles}
          onPress={onPress}
          testID={testID ? `${testID}-arrow-${side}` : undefined}
        />
      </View>
    </View>
  );
}

export interface StripArrowsProps {
  /** The ends that hide segments: an arrow stands at each. */
  readonly edges: StripEdges;
  /** The strip's own look. */
  readonly variant: SegmentedControlVariant;
  /** Moves the strip most of its own width along: 1 towards the end, -1 back. */
  readonly onPage: (direction: 1 | -1) => void;
  readonly testID: string | undefined;
}

/**
 * The arrows at the ends of a scrolling strip that hide segments: they show there are more, and move
 * the strip for a mouse with no sideways wheel. Hidden from screen readers and skipped by the
 * keyboard, which reach every segment themselves and bring it into view.
 *
 *   <StripArrows edges={{ start: false, end: true }} variant="pill" onPage={page} testID="tabs" />
 */
export function StripArrows({ edges, variant, onPage, testID }: StripArrowsProps) {
  const shared = { variant, testID };
  return (
    <>
      {edges.start ? <StripArrow {...shared} side="start" onPress={() => onPage(-1)} /> : null}
      {edges.end ? <StripArrow {...shared} side="end" onPress={() => onPage(1)} /> : null}
    </>
  );
}
