import type { ReactNode } from "react";

import { FilterChip, Row, ScrollRow, SegmentedControl, Stack, Text, useLayoutAt } from "@ampm/ui";

import { rowsInView, type BudgetBy, type BudgetRow, type BudgetView } from "./budget-groups";

const VIEWS: ReadonlyArray<{ readonly view: BudgetView; readonly label: string }> = [
  { view: "all", label: "All" },
  { view: "to_ask", label: "Still to ask" },
  { view: "waiting", label: "With the family" },
  { view: "approved", label: "Approved" },
];

const SORTS: ReadonlyArray<{ readonly value: BudgetBy; readonly label: string }> = [
  { value: "category", label: "By category" },
  { value: "function", label: "By function" },
];

/** What the tab is, what the family sees of it, and what can be done about it. */
export function BudgetHeader({ actions }: { readonly actions: ReactNode }) {
  return (
    <Row gap={4} justify="between" align="center" wrap>
      <Stack className="min-w-72 flex-1">
        <Text variant="title" accessibilityRole="header" aria-level={2}>
          Budget
        </Text>
        <Text tone="muted">
          The family sees only the lines they’re shown: what’s planned and what’s approved, and
          nothing of our costs.
        </Text>
      </Stack>
      {actions}
    </Row>
  );
}

export interface BudgetLooksProps {
  readonly rows: readonly BudgetRow[];
  readonly view: BudgetView;
  readonly onView: (view: BudgetView) => void;
  readonly by: BudgetBy;
  readonly onSort: (by: BudgetBy) => void;
}

/** Which lines to look at, and what they stand under. */
export function BudgetLooks({ rows, view, onView, by, onSort }: BudgetLooksProps) {
  const isWide = useLayoutAt("md");
  const sort = (value: string): void => {
    const next = SORTS.find((each) => each.value === value);
    if (next) onSort(next.value);
  };
  return (
    <Row gap={3} justify="between" align="center" wrap>
      <ScrollRow
        bleeds
        contentClassName="gap-2"
        accessibilityLabel="Which lines"
        testID="budget-views"
      >
        {VIEWS.map((each) => (
          <FilterChip
            key={each.view}
            label={each.label}
            count={rowsInView(rows, each.view).length}
            selected={each.view === view}
            onPress={() => onView(each.view)}
            testID={`budget-view-${each.view}`}
          />
        ))}
      </ScrollRow>
      <SegmentedControl
        accessibilityLabel="Sort the lines"
        options={SORTS}
        value={by}
        onChange={sort}
        size="sm"
        fullWidth={!isWide}
        className={isWide ? undefined : "w-full"}
        testID="budget-by"
      />
    </Row>
  );
}
