import type { ReactNode } from "react";

import { SplitPane, useLayoutAt } from "@ampm/ui";

export interface EnquiriesSplitProps {
  /** The list beside the enquiry from 1024, the phone's list on the list page, or nothing. */
  readonly queue: ReactNode;
  /** The open enquiry (or its loading state). */
  readonly children: ReactNode;
}

/**
 * Admin-Enquiries' frame: from 1024 the list (320) at the left of the open enquiry, 20 apart; below that
 * one column. One tree at every width (`SplitPane` keys its two slots, and an empty slot stays a slot),
 * so what is under way in the enquiry survives a tablet turning or the window crossing 1024.
 */
export function EnquiriesSplit({ queue, children }: EnquiriesSplitProps) {
  const isSplit = useLayoutAt("lg");
  return (
    <SplitPane
      side={queue}
      sidePosition="start"
      sideFirstWhenStacked
      sideWidth="md"
      align="start"
      gap={isSplit ? 5 : 0}
      testID="enquiries-split"
    >
      {children}
    </SplitPane>
  );
}
