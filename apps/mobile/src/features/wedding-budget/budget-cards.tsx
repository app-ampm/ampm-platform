import type { Money } from "@ampm/core";
import { InternalPanel, Row, Text } from "@ampm/ui";

import { AmountCard, FIGURE_CARD, FIGURE_SIZE } from "@/components/amount-card";

import type { RowsSum } from "./budget-groups";
import { approvedShare, costText, percentText, uncostedWords } from "./budget.format";

export interface MarginPanelProps {
  readonly costs: NonNullable<RowsSum["costs"]>;
  /** Whether it stands beside other figures, whose size it then takes. */
  readonly isInRow?: boolean | undefined;
}

/** What AMPM keeps of what is approved, and which lines that leaves out. */
export function MarginPanel({ costs, isInRow = false }: MarginPanelProps) {
  const left = uncostedWords(costs);
  const { marginPercent, margin, spent } = costs;
  return (
    <InternalPanel className={`${FIGURE_CARD} rounded-xl md:rounded-3xl`} testID="budget-margin">
      <Text variant="title" accessibilityRole="text" className={isInRow ? FIGURE_SIZE : undefined}>
        {marginPercent === null ? "No margin yet" : `${percentText(marginPercent)} margin`}
      </Text>
      {marginPercent === null ? null : (
        <Text tone="muted">{`${costText(margin)} on what’s approved`}</Text>
      )}
      {spent.minor > 0 ? <Text tone="muted">{`${costText(spent)} spent so far`}</Text> : null}
      {left ? <Text tone="muted">{left}</Text> : null}
    </InternalPanel>
  );
}

export interface BudgetCardsProps {
  /** Every line the reader works on, added up. */
  readonly total: RowsSum;
  /** What waits for the family's yes; null while nothing does. */
  readonly waiting: { readonly amount: Money; readonly note: string } | null;
  /** What the client has paid AMPM; null until something has come, or for one who does not read it. */
  readonly paid: Money | null;
}

/**
 * What the budget comes to (Admin-Budget): planned, approved, what waits for the family, and AMPM's margin for
 * those who may know all of its costs, with what the client has paid (D-325) for those who read it.
 *
 *   <BudgetCards total={sumRows(rows, readsAllCosts)} waiting={null} paid={null} />
 */
export function BudgetCards({ total: { sum, costs }, waiting, paid }: BudgetCardsProps) {
  return (
    <Row gap={3.5} align="stretch" wrap testID="budget-cards">
      <AmountCard label="Planned" amount={sum.planned} testID="budget-planned" />
      <AmountCard
        label="Approved"
        amount={sum.approved}
        share={{ value: approvedShare(sum), of: "what is planned" }}
        testID="budget-approved"
      />
      {waiting ? (
        <AmountCard
          label="With the family"
          amount={waiting.amount}
          note={waiting.note}
          testID="budget-waiting"
        />
      ) : null}
      {paid ? <AmountCard label="Paid by the family" amount={paid} testID="budget-paid" /> : null}
      {costs ? <MarginPanel costs={costs} isInRow /> : null}
    </Row>
  );
}
