import type { ReactNode } from "react";

import { decidedCount, type ApprovalCounts } from "@ampm/core";
import { FilterChip, Row, ScrollRow, Stack, Text } from "@ampm/ui";

import { trackerTitle } from "./tracker.format";

/** Which of them to look at (Admin-Approvals' chips). */
export type TrackerView = "waiting" | "decided" | "all";

const VIEWS: ReadonlyArray<{ readonly view: TrackerView; readonly label: string }> = [
  { view: "waiting", label: "Waiting" },
  { view: "decided", label: "Decided" },
  { view: "all", label: "All" },
];

export interface TrackerHeaderProps {
  readonly counts: ApprovalCounts;
  readonly view: TrackerView;
  readonly onView: (view: TrackerView) => void;
  /** What can be done about them, at the right from 768 and under the words on a phone. */
  readonly actions: ReactNode;
}

/** How many wait for the family, what can be done about it, and the chips that narrow the list. */
export function TrackerHeader({ counts, view, onView, actions }: TrackerHeaderProps) {
  const decided = decidedCount(counts);
  const count = { waiting: counts.waiting, decided, all: counts.waiting + decided };
  return (
    <Stack gap={4.5}>
      <Row gap={4} justify="between" align="center" wrap>
        <Stack className="min-w-72 flex-1">
          <Text variant="title" accessibilityRole="header" aria-level={2}>
            {trackerTitle(counts)}
          </Text>
          <Text tone="muted">Everything they’ve been asked to decide, and what they said</Text>
        </Stack>
        {actions}
      </Row>
      <ScrollRow
        bleeds
        contentClassName="gap-2"
        accessibilityLabel="Which approvals"
        testID="approvals-views"
      >
        {VIEWS.map((each) => (
          <FilterChip
            key={each.view}
            label={each.label}
            count={count[each.view]}
            selected={each.view === view}
            onPress={() => onView(each.view)}
            testID={`approvals-view-${each.view}`}
          />
        ))}
      </ScrollRow>
    </Stack>
  );
}
