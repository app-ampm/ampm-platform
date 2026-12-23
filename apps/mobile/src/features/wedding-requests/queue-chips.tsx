import type { StaffClientRequestCounts, StaffRequestView } from "@ampm/core";
import { FilterChip, ScrollRow } from "@ampm/ui";

import { queueViews } from "./queue.format";

export interface QueueChipsProps {
  readonly counts: StaffClientRequestCounts | undefined;
  readonly view: StaffRequestView;
  readonly onView: (view: StaffRequestView) => void;
  /** Whether they take requests on, so some can be their own. */
  readonly takesThemOn: boolean;
}

/** Which requests to look at, each with how many there are. */
export function QueueChips({ counts, view, onView, takesThemOn }: QueueChipsProps) {
  return (
    <ScrollRow
      bleeds
      contentClassName="gap-2"
      accessibilityLabel="Which requests"
      testID="requests-views"
    >
      {queueViews(takesThemOn).map((option) => (
        <FilterChip
          key={option.view}
          label={option.label}
          count={counts && option.count(counts)}
          selected={option.view === view}
          onPress={() => onView(option.view)}
          testID={`requests-view-${option.view}`}
        />
      ))}
    </ScrollRow>
  );
}
