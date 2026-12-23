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
  onReselect,
  size,
  variant,
  fullWidth,
  share,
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
      <SegmentRow
        {...{ options, value, onChange, onReselect, size, variant, fullWidth, share, testID }}
      />
    </View>
  );
}

/**
 * Festival Night's segmented control and tab strip: on night a night-card track with the selected
 * segment on peacock, on paper a pearl-shade track with it on midnight. The pill slides to the next
 * selection (it jumps under reduced motion). `fullWidth` shares the width
 * equally (the enquiry / demo switch, Waiting / Decided), or `share="by-label"` by the words; `scrollable` lets a long strip scroll inside
 * the track and keeps the selected tab centred (Overview, Rooms, Venues, Rates, Menus, Location),
 * with an arrow at each end that hides some.
 * Screen readers hear a tab list of tabs with their selected state; every segment has a 44px target,
 * takes Space and Enter on the web, and shows the focus ring. `variant="tabs"` drops the track and gives
 * each section a pill of its own (a record's sections: Venues, Rooms, Rates, Menus).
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
  share,
  ...track
}: SegmentedControlProps) {
  return scrollable ? (
    <ScrollTrack {...track} size={size} variant={variant} />
  ) : (
    <StaticTrack {...track} size={size} variant={variant} fullWidth={fullWidth} share={share} />
  );
}
