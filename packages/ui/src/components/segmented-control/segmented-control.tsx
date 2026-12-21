import { View } from "react-native";

import { cn } from "../../lib/cn";
import { ScrollTrack } from "./scroll-track";
import { SegmentRow } from "./segment-row";
import { segmentedTrackStyles } from "./segmented-control.styles";
import type { SegmentedControlProps, SegmentedTrackProps } from "./segmented-control.types";

function StaticTrack({
  options,
  value,
  onChange,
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
      <SegmentRow {...{ options, value, onChange, size, variant, fullWidth, testID }} />
    </View>
  );
}

/**
 * Peacock Night's segmented control and tab strip: a midnight pill track with a pearl 16% stroke, the
 * selected segment on a peacock pill with a midnight label that slides to the next selection (it jumps
 * under reduced motion), the others pearl 80% with a pearl 8% hover. `fullWidth` shares the width
 * equally (the enquiry / demo switch, Waiting / Decided); `scrollable` lets a long strip scroll inside
 * the track and keeps the selected tab centred (Overview, Rooms, Venues, Rates, Menus, Location),
 * with an arrow at each end that hides some.
 * Screen readers hear a tab list of tabs with their selected state; every segment has a 44px target,
 * takes Space and Enter on the web, and shows the gold border and halo on keyboard focus.
 * `variant="underline"` drops the track and marks the selected tab with a sliding gold line instead
 * (a record's sections: T3 Activity / Demo / Account, T5 Rooms / Rate cards / Media).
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
  return scrollable ? (
    <ScrollTrack {...track} size={size} variant={variant} />
  ) : (
    <StaticTrack {...track} size={size} variant={variant} fullWidth={fullWidth} />
  );
}
