import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";

import { cn } from "../../lib/cn";
import { StripArrows } from "../segmented-control/strip-arrows";
import { SCROLL_THROTTLE_MS, useScrollStrip } from "../segmented-control/use-scroll-strip";

export interface ScrollRowProps {
  readonly children: ReactNode;
  /** What the row is, for a screen reader: "Search filters". */
  readonly accessibilityLabel?: string | undefined;
  /** Runs to a phone's screen edges, past the page's 18 gutters, so what is cut leaves the page. */
  readonly bleeds?: boolean | undefined;
  readonly className?: string | undefined;
  /** The row inside: its gap and how its items share the width. */
  readonly contentClassName?: string | undefined;
  readonly testID?: string | undefined;
}

/**
 * One line of chips or tiles that scrolls sideways when it is longer than its place, with an arrow at each
 * end that hides some, as on a strip of tabs: nothing is out of sight without a sign of it. Where the
 * window has the room, wrap them in a `Row` instead.
 *
 *   <ScrollRow bleeds accessibilityLabel="Search filters">{chips}</ScrollRow>
 */
export function ScrollRow({
  children,
  accessibilityLabel,
  bleeds = false,
  className,
  contentClassName,
  testID,
}: ScrollRowProps) {
  const { scroll, edges, page, row: _row, onViewportLayout, ...strip } = useScrollStrip();
  return (
    <View className={cn("relative shrink", bleeds && "-mx-4.5", className)}>
      <ScrollView
        ref={scroll}
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={SCROLL_THROTTLE_MS}
        accessibilityLabel={accessibilityLabel}
        // A scroll view grows to fill a flex column; the row keeps its own height. The padding a browser
        // keeps clear as it scrolls stops a chip the Tab key moves to from landing under an arrow.
        className="grow-0 web:scroll-px-12"
        // 4 above and below keep the chips' 44 targets, which a sideways scroll would clip.
        contentContainerClassName={cn("gap-2 py-1", bleeds && "px-4.5", contentClassName)}
        testID={testID}
        onLayout={onViewportLayout}
        {...strip}
      >
        {children}
      </ScrollView>
      <StripArrows edges={edges} variant="nav" onPage={page} testID={testID} />
    </View>
  );
}
