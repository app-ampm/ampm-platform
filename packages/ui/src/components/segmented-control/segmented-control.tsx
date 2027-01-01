import { View } from "react-native";

import { useLargeText } from "../../hooks/use-large-text";
import { cn } from "../../lib/cn";
import { ScrollTrack } from "./scroll-track";
import { SegmentRow } from "./segment-row";
import { segmentedTrackStyles } from "./segmented-control.styles";
import type { SegmentedControlProps, SegmentedTrackProps } from "./segmented-control.types";

function StaticTrack({
  options,
  value,
  onChange,
  onReselect,
  size,
  variant,
  fullWidth,
  className,
  testID,
  ...rest
}: SegmentedTrackProps) {
  return (
    <View
      accessibilityRole="tablist"
      className={cn(segmentedTrackStyles({ variant, fullWidth }), className)}
      testID={testID}
      {...rest}
    >
      <SegmentRow {...{ options, value, onChange, onReselect, size, variant, fullWidth, testID }} />
    </View>
  );
}

/**
 * Dusk's segmented control and tab strip: a panel track with the selected
 * segment on brown. It slides to the next
 * selection (it jumps under reduced motion). `fullWidth` shares the width
 * equally (the enquiry / demo switch, Waiting / Decided); `scrollable` lets a long strip scroll inside
 * the track and keeps the selected tab centred (Overview, Rooms, Venues, Rates, Menus, Location),
 * with an arrow at each end that hides some.
 * Screen readers hear a tab list of tabs with their selected state; every segment has a 44px target,
 * takes Space and Enter on the web, and shows the focus ring. `variant="tabs"` drops the track and gives
 * each section a line of its own under it when chosen (a record's sections: Venues, Rooms, Rates, Menus).
 *
 *   <SegmentedControl
 *     accessibilityLabel="Approvals"
 *     fullWidth
 *     options={[{ value: "waiting", label: "Waiting", badge: 4 }, { value: "decided", label: "Decided", badge: 11 }]}
 *     value={tab}
 *     onChange={setTab}
 *   />
 */
export function SegmentedControl({
  size = "md",
  variant = "pill",
  scrollable = false,
  fullWidth = false,
  ...track
}: SegmentedControlProps) {
  // Large text: the segments scroll rather than be cut or run off the page.
  const isLargeText = useLargeText();
  return scrollable || isLargeText ? (
    <ScrollTrack {...track} size={size} variant={variant} />
  ) : (
    <StaticTrack {...track} size={size} variant={variant} fullWidth={fullWidth} />
  );
}
