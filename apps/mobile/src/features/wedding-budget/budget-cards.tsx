import { clientAmount, type Money } from "@ampm/core";
import { Card, InternalPanel, MoneyText, ProgressBar, Row, Text } from "@ampm/ui";

import type { RowsSum } from "./budget-groups";
import { approvedShare, costText, percentText, uncostedWords } from "./budget.format";

/** Four across on a computer, two on a tablet, one under another on a phone. */
const CARD = "w-full md:w-auto md:min-w-56 md:flex-1";

interface AmountCardProps {
  readonly label: string;
  readonly amount: Money;
  readonly note?: string | undefined;
  /** How much of what is planned it is; left out for the plan itself. */
  readonly share?: number | undefined;
  readonly testID: string;
}

function AmountCard({ label, amount, note, share, testID }: AmountCardProps) {
  return (
    <Card tone="night" className={`${CARD} gap-1.5 rounded-xl md:rounded-3xl`} testID={testID}>
      <Text variant="label" tone="muted">
        {label}
      </Text>
      <MoneyText amount={clientAmount(amount.minor)} variant="title" />
      {share === undefined ? null : (
        <ProgressBar value={share} label={`${label}, of what is planned`} className="mt-1.5" />
      )}
      {note ? (
        <Text tone="muted" className="text-md">
          {note}
        </Text>
      ) : null}
    </Card>
  );
}

/** What AMPM keeps of what is approved, and which lines that leaves out. */
export function MarginPanel({ costs }: { readonly costs: NonNullable<RowsSum["costs"]> }) {
  const left = uncostedWords(costs);
  const { marginPercent, margin, spent } = costs;
  return (
    <InternalPanel className={`${CARD} rounded-xl md:rounded-3xl`} testID="budget-margin">
      <Text variant="title">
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
}

/**
 * What the budget comes to (Admin-Budget): planned, approved, what waits for the family, and AMPM's margin for
 * those who may know all of its costs. What the client has paid joins with the payments (slice 3d).
 *
 *   <BudgetCards total={sumRows(rows, readsAllCosts)} waiting={null} />
 */
export function BudgetCards({ total: { sum, costs }, waiting }: BudgetCardsProps) {
  return (
    <Row gap={3.5} align="stretch" wrap testID="budget-cards">
      <AmountCard label="Planned" amount={sum.planned} testID="budget-planned" />
      <AmountCard
        label="Approved"
        amount={sum.approved}
        share={approvedShare(sum)}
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
      {costs ? <MarginPanel costs={costs} /> : null}
    </Row>
  );
}
