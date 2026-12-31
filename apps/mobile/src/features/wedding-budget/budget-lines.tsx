import { useState } from "react";

import type { WeddingProjectStaffView } from "@ampm/core";
import { EmptyState, Section, Stack, Text, useLayoutAt } from "@ampm/ui";

import { TablePanel } from "@/components/table-panel";

import { groupRows, rowsInView, sumRows, type BudgetBy, type BudgetView } from "./budget-groups";
import { BudgetSort, BudgetViews } from "./budget-looks";
import { BudgetRowsList } from "./budget-rows";
import { BudgetTable, type BudgetListProps } from "./budget-table";
import { useBudgetPermissions } from "./use-budget-permissions";
import type { BudgetRows } from "./use-budget-rows";
import { useFolded } from "./use-folded";

const NONE: Readonly<Record<Exclude<BudgetView, "all">, { title: string; description: string }>> = {
  to_ask: {
    title: "Nothing left to ask about",
    description: "Every line is approved or with the family.",
  },
  waiting: {
    title: "Nothing waits for them",
    description: "Ask the family about a line, and it waits here for their yes.",
  },
  approved: {
    title: "Nothing approved yet",
    description: "What the family says yes to is locked, and stands here.",
  },
};

/** What the family has of all this, and what the sums over our own columns are of. */
function noteWords({ hasCosts, showsMargin, showsSpent }: Record<string, boolean>): string {
  const family = "The family sees only the lines they’re shown, and nothing of our costs.";
  if (!hasCosts) return family;
  const margin = showsMargin ? " and margin" : "";
  const spent = showsSpent ? ", and what’s spent on every line" : "";
  return `Our cost${margin} add up approved lines only${spent}. ${family}`;
}

/** The table, with as many of its columns as there is room for, and what its sums are of. */
function LinesTable({ list, addsUpCosts }: { list: BudgetListProps; addsUpCosts: boolean }) {
  const showsMargin = useLayoutAt("lg");
  const showsSpent = useLayoutAt("xl");
  return (
    <TablePanel testID="budget-card">
      <BudgetTable {...list} showsMargin={showsMargin} showsSpent={showsSpent} />
      <Text tone="muted" className="px-3 pt-4 text-sm lg:px-3.5">
        {noteWords({ hasCosts: addsUpCosts, showsMargin, showsSpent })}
      </Text>
    </TablePanel>
  );
}

export type BudgetLinesProps = Pick<BudgetRows, "rows" | "readsAllCosts"> & {
  readonly budget: NonNullable<BudgetRows["budget"]>;
  readonly wedding: WeddingProjectStaffView;
};

/**
 * Every line of the budget with its amounts, under its category or its function (AFinance's "By category"), and which
 * of them to look at.
 *
 *   <BudgetLines wedding={wedding} budget={budget} rows={rows} readsAllCosts={readsAllCosts} />
 */
export function BudgetLines({ wedding, budget, rows, readsAllCosts }: BudgetLinesProps) {
  const isTable = useLayoutAt("md");
  const { readsCosts } = useBudgetPermissions(wedding);
  const [view, setView] = useState<BudgetView>("all");
  const [by, setBy] = useState<BudgetBy>("category");
  const folded = useFolded(rows.length);
  const shown = rowsInView(rows, view);
  const list = {
    projectId: wedding.id,
    groups: groupRows(budget, shown, by, readsAllCosts),
    by,
    total: sumRows(shown, readsAllCosts),
    readsCosts,
    ...folded,
  };
  const table = isTable ? (
    <LinesTable list={list} addsUpCosts={readsAllCosts} />
  ) : (
    <BudgetRowsList {...list} />
  );
  return (
    <Section title="Line by line" trailing={<BudgetSort by={by} onSort={setBy} />}>
      <Stack gap={4}>
        <BudgetViews rows={rows} view={view} onView={setView} />
        {shown.length === 0 && view !== "all" ? (
          <EmptyState {...NONE[view]} icon="check-circle" testID="budget-none-in-view" />
        ) : (
          table
        )}
      </Stack>
    </Section>
  );
}
