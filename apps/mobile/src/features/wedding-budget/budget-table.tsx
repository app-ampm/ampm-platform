import type { ReactNode } from "react";
import { View } from "react-native";

import { DataTable, Icon, Row, Text, type DataTableColumn } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { weddingBudgetLineHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { Cost, Margin, Price, Spent, SumPrice } from "./budget-amounts";
import type { BudgetBy, BudgetGroup, BudgetRow, RowsSum } from "./budget-groups";
import { lineChip, lineDetail, linesCount, lineSummary, priceText } from "./budget.format";

export interface BudgetListProps {
  readonly projectId: string;
  readonly groups: readonly BudgetGroup[];
  readonly by: BudgetBy;
  /** All the lines shown, added up. */
  readonly total: RowsSum;
  /** Whether any line comes with what it costs AMPM. */
  readonly readsCosts: boolean;
  readonly isFolded: (key: string) => boolean;
  readonly onFold: (key: string) => void;
}

export interface BudgetTableProps extends BudgetListProps {
  /** Whether there is room for the margin beside the cost; the panel above has the whole, and a line's page its own. */
  readonly showsMargin: boolean;
  /** Whether there is room beside the cost and the margin for what was spent, which each line's page has too. */
  readonly showsSpent: boolean;
}

type TableRow =
  | { readonly kind: "group"; readonly group: BudgetGroup; readonly isFolded: boolean }
  | { readonly kind: "line"; readonly row: BudgetRow }
  | { readonly kind: "total"; readonly total: RowsSum };

/** A group's heading, then its lines while it is open, and the total at the foot. */
function tableRows({ groups, total, isFolded }: BudgetListProps): readonly TableRow[] {
  const rows = groups.flatMap((group): TableRow[] => {
    const heading: TableRow = { kind: "group", group, isFolded: isFolded(group.key) };
    return heading.isFolded
      ? [heading]
      : [heading, ...group.rows.map((row): TableRow => ({ kind: "line", row }))];
  });
  return [...rows, { kind: "total", total }];
}

const rowKey = (row: TableRow): string => {
  if (row.kind === "line") return row.row.line.id;
  return row.kind === "group" ? `group-${row.group.key}` : "total";
};

/** What a heading says to a screen reader: its sums, and whether its lines are on show. */
export function groupSummary({ name, sum, rows }: BudgetGroup, isFolded: boolean): string {
  const amounts = `planned ${priceText(sum.planned)}, approved ${priceText(sum.approved)}`;
  return `${name}, ${linesCount(rows.length)}, ${amounts}, ${isFolded ? "folded" : "open"}`;
}

function GroupName({
  group,
  isFolded,
}: {
  readonly group: BudgetGroup;
  readonly isFolded: boolean;
}) {
  return (
    <Row gap={2}>
      <Icon name={isFolded ? "chevron-right" : "chevron-down"} size="sm" tone="accent" />
      <Text weight="semibold" tone="primary" className="min-w-0 shrink text-md">
        {group.name}
      </Text>
      <Text tone="muted" className="text-sm">
        {linesCount(group.rows.length)}
      </Text>
    </Row>
  );
}

function LineName({ row: { line }, by }: { readonly row: BudgetRow; readonly by: BudgetBy }) {
  return (
    <View className="pl-7" testID={`budget-line-${line.id}`}>
      <Text tone="primary" className="min-w-0 text-md">
        {line.title}
      </Text>
      <Row gap={3} wrap>
        <Text tone="muted" className="text-sm">
          {lineDetail(line, by)}
        </Text>
        <StatusMark {...lineChip(line)} />
      </Row>
    </View>
  );
}

function NameCell({ row, by }: { readonly row: TableRow; readonly by: BudgetBy }) {
  if (row.kind === "group") return <GroupName group={row.group} isFolded={row.isFolded} />;
  if (row.kind === "line") return <LineName row={row.row} by={by} />;
  return (
    <Text weight="semibold" tone="primary" className="text-md">
      Total
    </Text>
  );
}

/** What a heading or the total adds up to; null for a line, which has amounts of its own. */
function sumOf(row: TableRow): RowsSum | null {
  if (row.kind === "line") return null;
  return row.kind === "group" ? row.group : row.total;
}

const amountColumn = (
  column: Pick<DataTableColumn<TableRow>, "key" | "header" | "width" | "internal">,
  ofLine: (row: BudgetRow) => ReactNode,
  ofSum: (sum: RowsSum) => ReactNode,
): DataTableColumn<TableRow> => ({
  ...column,
  align: "end",
  render: (row) => {
    if (row.kind === "line") return ofLine(row.row);
    const sum = sumOf(row);
    return sum ? ofSum(sum) : null;
  },
});

const SPENT_COLUMN = amountColumn(
  { key: "spent", header: "Spent", width: 112, internal: true },
  ({ costs }) => (costs ? <Spent amount={costs.spent} /> : null),
  ({ costs }) => (costs ? <Spent amount={costs.spent} /> : null),
);

const MARGIN_COLUMN = amountColumn(
  { key: "margin", header: "Margin", width: 96, internal: true },
  ({ costs }) => <Margin percent={costs?.marginPercent ?? null} />,
  ({ costs }) => <Margin percent={costs?.marginPercent ?? null} />,
);

function costColumns({
  showsSpent,
  showsMargin,
}: Pick<BudgetTableProps, "showsSpent" | "showsMargin">): DataTableColumn<TableRow>[] {
  return [
    amountColumn(
      { key: "cost", header: "Our cost", width: 116, internal: true },
      ({ costs }) => (costs ? <Cost amount={costs.cost} /> : null),
      ({ costs, sum }) => (costs && sum.approved.minor > 0 ? <Cost amount={costs.cost} /> : null),
    ),
    ...(showsSpent ? [SPENT_COLUMN] : []),
    ...(showsMargin ? [MARGIN_COLUMN] : []),
  ];
}

function budgetColumns(props: BudgetTableProps): DataTableColumn<TableRow>[] {
  const { by, readsCosts } = props;
  return [
    {
      key: "what",
      header: by === "category" ? "Category" : "Function",
      width: 216,
      grow: true,
      render: (row) => <NameCell row={row} by={by} />,
    },
    amountColumn(
      { key: "planned", header: "Planned", width: 116 },
      ({ line }) => <Price amount={line.estimate} none="No amount" />,
      ({ sum }) => <SumPrice amount={sum.planned} none="No amount" />,
    ),
    amountColumn(
      { key: "approved", header: "Approved", width: 116 },
      ({ line }) => <Price amount={line.approved} none="Not yet" />,
      ({ sum }) => <SumPrice amount={sum.approved} none="Not yet" />,
    ),
    ...(readsCosts ? costColumns(props) : []),
  ];
}

/**
 * The budget as one table from 768 up (Admin-Budget): its lines under a heading for each category or
 * function, which folds them, and what AMPM pays beside what the family reads. A line opens its page.
 */
export function BudgetTable(props: BudgetTableProps) {
  const { projectId, by, onFold } = props;
  const link = usePageLink();
  const labelOf = (row: TableRow): string => {
    if (row.kind === "line") return lineSummary(row.row.line, by);
    return row.kind === "group" ? groupSummary(row.group, row.isFolded) : "Total";
  };
  return (
    <DataTable
      columns={budgetColumns(props)}
      rows={tableRows(props)}
      keyExtractor={rowKey}
      rowLink={(row) => {
        if (row.kind === "line") return link(weddingBudgetLineHref(projectId, row.row.line.id));
        return row.kind === "group" ? { onPress: () => onFold(row.group.key) } : undefined;
      }}
      rowAccessibilityLabel={labelOf}
      testID="budget-table"
    />
  );
}
