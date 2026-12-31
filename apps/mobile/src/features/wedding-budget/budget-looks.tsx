import { FilterChip, ScrollRow, SegmentedControl, useLayoutAt } from "@ampm/ui";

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

export interface BudgetViewsProps {
  readonly rows: readonly BudgetRow[];
  readonly view: BudgetView;
  readonly onView: (view: BudgetView) => void;
}

/** Which lines to look at, each with how many there are. */
export function BudgetViews({ rows, view, onView }: BudgetViewsProps) {
  return (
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
  );
}

export interface BudgetSortProps {
  readonly by: BudgetBy;
  readonly onSort: (by: BudgetBy) => void;
}

/** What the lines stand under: their category or their function. */
export function BudgetSort({ by, onSort }: BudgetSortProps) {
  const isWide = useLayoutAt("md");
  const sort = (value: string): void => {
    const next = SORTS.find((each) => each.value === value);
    if (next) onSort(next.value);
  };
  return (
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
  );
}
