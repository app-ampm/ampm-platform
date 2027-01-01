import { ScrollView, View } from "react-native";

import { cn } from "../../lib/cn";
import { SegmentRow } from "./segment-row";
import {
  segmentedScrollContentStyles,
  segmentedScrollFrameStyles,
  segmentedScrollStyles,
} from "./segmented-control.styles";
import type { SegmentedTrackProps } from "./segmented-control.types";
import { StripArrows } from "./strip-arrows";
import { SCROLL_THROTTLE_MS, useScrollStrip } from "./use-scroll-strip";

/** The strip whose segments scroll sideways inside it, with an arrow at each end that hides some. */
export function ScrollTrack({
  options,
  value,
  onChange,
  onReselect,
  size,
  variant,
  className,
  style,
  testID,
  onLayout,
  ...rest
}: Omit<SegmentedTrackProps, "fullWidth">) {
  const { scroll, edges, page, row, onViewportLayout, ...strip } = useScrollStrip();
  return (
    <View className={cn(segmentedScrollFrameStyles({ variant }), className)} style={style}>
      <ScrollView
        ref={scroll}
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityRole="tablist"
        className={segmentedScrollStyles({ variant })}
        contentContainerClassName={segmentedScrollContentStyles({ size, variant })}
        scrollEventThrottle={SCROLL_THROTTLE_MS}
        testID={testID}
        onLayout={(event) => {
          onViewportLayout(event);
          onLayout?.(event);
        }}
        {...strip}
        {...rest}
      >
        <SegmentRow
          {...{ options, value, onChange, onReselect, size, variant, testID, fullWidth: false }}
          {...row}
        />
      </ScrollView>
      <StripArrows edges={edges} variant={variant} onPage={page} testID={testID} />
    </View>
  );
}
