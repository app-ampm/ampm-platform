import { useEffect } from "react";
import { View } from "react-native";

import { useArrowKeys } from "../../hooks/use-arrow-keys";
import { useTabIndicator, type TabIndicator } from "../../hooks/use-tab-indicator";
import { AnimatedView } from "../../lib/animated-view";
import type { TabSlot } from "../../lib/tab-positions";
import { Segment } from "./segment";
import {
  segmentIndicatorStyles,
  segmentedRowStyles,
  type SegmentedControlVariant,
} from "./segmented-control.styles";
import type { SegmentedTrackProps } from "./segmented-control.types";

export interface SegmentRowProps extends Pick<
  SegmentedTrackProps,
  "options" | "value" | "onChange" | "onReselect" | "size" | "variant" | "fullWidth" | "testID"
> {
  /** Told where the selected segment is, once measured and whenever that changes. */
  readonly onSelectedFrame?: ((frame: TabSlot) => void) | undefined;
  /** Told where a segment is, once measured, when the keyboard moves to it. */
  readonly onKeyboardFrame?: ((frame: TabSlot | undefined) => void) | undefined;
}

interface IndicatorProps {
  readonly indicator: TabIndicator;
  readonly variant: SegmentedControlVariant;
  readonly testID?: string;
}

function SegmentIndicator({ indicator, variant, testID }: IndicatorProps) {
  return (
    <AnimatedView
      pointerEvents="none"
      className={segmentIndicatorStyles({ variant })}
      // Measured width and an animated offset: both are run-time numbers.
      style={{ width: indicator.width, transform: [{ translateX: indicator.translateX }] }}
      testID={testID}
    />
  );
}

/** The segments, and the pill that slides behind the selected one, measured in one row. */
export function SegmentRow({
  options,
  value,
  onSelectedFrame,
  onKeyboardFrame,
  testID,
  ...shared
}: SegmentRowProps) {
  const values = options.map((option) => option.value);
  const indicator = useTabIndicator(value, values);
  const { variant, fullWidth } = shared;
  const arrowKeys = useArrowKeys("tab");
  const active = indicator.slots[value];
  useEffect(() => {
    if (active) onSelectedFrame?.(active);
  }, [active, onSelectedFrame]);
  return (
    <View className={segmentedRowStyles({ variant, fullWidth })} {...arrowKeys}>
      {indicator.ready ? (
        <SegmentIndicator
          indicator={indicator}
          variant={variant}
          {...(testID ? { testID: `${testID}-indicator` } : {})}
        />
      ) : null}
      {options.map((option) => (
        <Segment
          key={option.value}
          {...shared}
          option={option}
          selected={option.value === value}
          indicator={indicator.ready}
          onLayout={(event) => indicator.onTabLayout(option.value, event)}
          onKeyboardReach={() => onKeyboardFrame?.(indicator.slots[option.value])}
          testID={testID ? `${testID}-${option.value}` : undefined}
        />
      ))}
    </View>
  );
}
