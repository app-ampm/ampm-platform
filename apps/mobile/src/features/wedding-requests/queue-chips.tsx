import type { StaffClientRequestCounts, StaffRequestView } from "@ampm/core";
import { FilterChip, Row, ScrollRow } from "@ampm/ui";

import { queueViews } from "./queue.format";

export interface QueueChipsProps {
  readonly counts: StaffClientRequestCounts | undefined;
  readonly view: StaffRequestView;
  readonly onView: (view: StaffRequestView) => void;
  /** Whether they take requests on, so some can be their own. */
  readonly takesThemOn: boolean;
  /** Over a list in a column of its own, where they go on to a second line instead of rolling. */
  readonly wraps?: boolean | undefined;
}

const LABEL = "Which requests";

/** Which requests to look at, each with how many there are. */
export function QueueChips({ counts, view, onView, takesThemOn, wraps }: QueueChipsProps) {
  const chips = queueViews(takesThemOn).map((option) => (
    <FilterChip
      key={option.view}
      label={option.label}
      count={counts && option.count(counts)}
      selected={option.view === view}
      onPress={() => onView(option.view)}
      testID={`requests-view-${option.view}`}
    />
  ));
  if (wraps) {
    return (
      <Row gap={2} wrap role="group" aria-label={LABEL} testID="requests-views">
        {chips}
      </Row>
    );
  }
  return (
    <ScrollRow bleeds contentClassName="gap-2" accessibilityLabel={LABEL} testID="requests-views">
      {chips}
    </ScrollRow>
  );
}
