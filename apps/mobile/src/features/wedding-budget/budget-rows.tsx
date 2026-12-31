import { Pressable, View } from "react-native";

import { Card, Icon, ListItem, Row, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { StatusMark } from "@/components/status-mark";
import { weddingBudgetLineHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { CostAndMargin, SumPrice } from "./budget-amounts";
import type { BudgetGroup, BudgetRow, RowsSum } from "./budget-groups";
import { groupSummary, type BudgetListProps } from "./budget-table";
import { lineChip, lineDetail, linesCount, lineSummary, priceText } from "./budget.format";

/** "₹12,00,000 planned, ₹11,00,000 approved"; one amount where both are the same, as the chip says which. */
function amountsLine({ line: { estimate, approved } }: BudgetRow): string {
  if (approved && approved.minor === estimate?.minor) return priceText(approved);
  const planned = estimate ? `${priceText(estimate)} planned` : "No amount yet";
  return approved ? `${planned}, ${priceText(approved)} approved` : planned;
}

/** Where the line stands, and what it costs AMPM for someone who may know. */
function LineFooter({ row: { line, costs } }: { readonly row: BudgetRow }) {
  return (
    <Row gap={2.5} wrap className="shrink">
      <StatusMark {...lineChip(line)} />
      {costs ? <CostAndMargin {...costs} /> : null}
    </Row>
  );
}

function SumLine({ total: { sum, costs } }: { readonly total: RowsSum }) {
  return (
    <View className="gap-1.5">
      <Row gap={3} justify="between">
        <Text tone="muted">Planned</Text>
        <SumPrice amount={sum.planned} none="No amount" />
      </Row>
      <Row gap={3} justify="between">
        <Text tone="muted">Approved</Text>
        <SumPrice amount={sum.approved} none="Not yet" />
      </Row>
      {costs ? (
        <Row gap={2} justify="end" wrap>
          <CostAndMargin {...costs} cost={sum.approved.minor > 0 ? costs.cost : null} />
        </Row>
      ) : null}
    </View>
  );
}

interface GroupCardProps extends Pick<BudgetListProps, "projectId" | "by" | "onFold"> {
  readonly group: BudgetGroup;
  readonly isFolded: boolean;
}

/** One category or function: a heading that folds its lines, what they add up to, and the lines. */
function GroupCard({ group, isFolded, projectId, by, onFold }: GroupCardProps) {
  const link = usePageLink();
  return (
    <Card className="gap-3" testID={`budget-group-${group.key}`}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={groupSummary(group, isFolded)}
        aria-expanded={!isFolded}
        onPress={() => onFold(group.key)}
        className="min-h-touch flex-row items-center gap-3"
      >
        <Text variant="heading" className="min-w-0 flex-1">
          {group.name}
        </Text>
        <Text tone="muted">{linesCount(group.rows.length)}</Text>
        <Icon name={isFolded ? "chevron-down" : "chevron-up"} size="sm" tone="accent" />
      </Pressable>
      <SumLine total={group} />
      {isFolded ? null : (
        <RowList>
          {group.rows.map((row) => (
            <ListItem
              key={row.line.id}
              tone="plain"
              title={row.line.title}
              titleLines={2}
              subtitle={lineDetail(row.line, by)}
              meta={amountsLine(row)}
              footer={<LineFooter row={row} />}
              showChevron
              {...link(weddingBudgetLineHref(projectId, row.line.id))}
              accessibilityLabel={lineSummary(row.line, by)}
              testID={`budget-line-${row.line.id}`}
            />
          ))}
        </RowList>
      )}
    </Card>
  );
}

/** The budget on a phone: a card for each category or function, with its lines one under another. */
export function BudgetRowsList({ groups, isFolded, ...rest }: BudgetListProps) {
  return (
    <View className="gap-3.5" testID="budget-rows">
      {groups.map((group) => (
        <GroupCard key={group.key} group={group} isFolded={isFolded(group.key)} {...rest} />
      ))}
    </View>
  );
}
