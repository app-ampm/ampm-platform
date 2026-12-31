import type { ReactNode } from "react";

import { useWeddingPayments } from "@ampm/api-client";
import { formatNearDay, type Money, type WeddingProjectStaffView } from "@ampm/core";
import { Card, cn, InternalPanel, ProgressBar, Row, Text } from "@ampm/ui";

import { currentMilestone, THE_REST } from "@/features/wedding-payments/payments.format";
import { usePaymentPermissions } from "@/features/wedding-payments/use-payment-permissions";

import type { RowsSum } from "./budget-groups";
import { approvedShare, marginWords, partWords, percentText, priceText } from "./budget.format";

/** Four across at a desk, two on a tablet, one under another on a phone. */
const BOX = "w-full gap-1 p-5 md:w-auto md:min-w-64 md:flex-1 md:p-6 xl:min-w-52";

function Figure({ value, isMain = false }: { readonly value: string; readonly isMain?: boolean }) {
  return (
    <Text
      variant="stat"
      accessibilityRole="none"
      className={cn(
        "py-1 text-4xl tabular-nums",
        isMain ? "font-display-semibold" : "font-display",
      )}
    >
      {value}
    </Text>
  );
}

interface FigureBoxProps {
  readonly label: string;
  readonly value: string;
  readonly note: string;
  /** The one that is gold: what has come in. */
  readonly isMain?: boolean | undefined;
  readonly children?: ReactNode;
  readonly testID: string;
}

function FigureBox({ label, value, note, isMain = false, children, testID }: FigureBoxProps) {
  return (
    <Card tone={isMain ? "figure" : "night"} padding="none" className={BOX} testID={testID}>
      <Text weight={isMain ? "semibold" : "normal"} className="text-sm">
        {label}
      </Text>
      <Figure value={value} isMain={isMain} />
      {children}
      <Text tone="muted" className="text-sm">
        {note}
      </Text>
    </Card>
  );
}

/** What AMPM keeps of what is approved, and which lines that leaves out: only for one who may know every cost. */
function MarginBox({ costs }: { readonly costs: NonNullable<RowsSum["costs"]> }) {
  const { marginPercent } = costs;
  return (
    <InternalPanel label="Margin" className={BOX} testID="budget-margin">
      <Figure value={marginPercent === null ? "None yet" : percentText(marginPercent)} />
      {marginWords(costs).map((words) => (
        <Text key={words} tone="muted" className="text-sm">
          {words}
        </Text>
      ))}
    </InternalPanel>
  );
}

/** What the client has paid, and what is asked of it next; nothing for one who does not read the payments. */
export function useClientMoney(wedding: WeddingProjectStaffView) {
  const { canRead } = usePaymentPermissions(wedding).client;
  const { data } = useWeddingPayments(wedding.id, { enabled: canRead });
  if (!data || data.milestones.length === 0) return null;
  const current = currentMilestone(data);
  return {
    milestones: data.milestones,
    received: data.totals.received,
    // One that nobody put a day on is not coming soon.
    next: current?.dueDate ? { ...current, dueDate: current.dueDate } : null,
  };
}

type ClientMoney = ReturnType<typeof useClientMoney>;

/** What has come in, over the part of the approved budget it is. */
function Received({ money, approved }: { money: NonNullable<ClientMoney>; approved: Money }) {
  const { received } = money;
  const share = approved.minor === 0 ? 0 : Math.min(received.minor / approved.minor, 1);
  return (
    <FigureBox
      label="Received"
      value={priceText(received)}
      note={
        approved.minor === 0
          ? "Nothing is approved yet"
          : `${partWords(share)} of the approved budget`
      }
      isMain
      testID="budget-paid"
    >
      <ProgressBar size="sm" value={share} className="my-1 md:hidden" />
    </FigureBox>
  );
}

export interface BudgetFiguresProps {
  /** Every line the reader works on, added up. */
  readonly total: RowsSum;
  /** What waits for the family's yes; null while nothing does. */
  readonly waiting: { readonly amount: Money; readonly note: string } | null;
  readonly money: ClientMoney;
}

/**
 * What a wedding's budget comes to (AFinance): what has come in, in gold; what the family approved of what is planned;
 * what waits for their yes, or else what they pay next; and AMPM's margin, behind the lock, for those who may know all
 * of its costs.
 *
 *   <BudgetFigures total={sumRows(rows, readsAllCosts)} waiting={null} money={useClientMoney(wedding)} />
 */
export function BudgetFigures({ total: { sum, costs }, waiting, money }: BudgetFiguresProps) {
  const next = money?.next;
  return (
    <Row gap={3} align="stretch" wrap testID="budget-cards">
      {money ? <Received money={money} approved={sum.approved} /> : null}
      <FigureBox
        label="Approved by the family"
        value={priceText(sum.approved)}
        note={`${partWords(approvedShare(sum))} of ${priceText(sum.planned)} planned`}
        testID="budget-approved"
      />
      {waiting ? (
        <FigureBox
          label="With the family"
          value={priceText(waiting.amount)}
          note={waiting.note}
          testID="budget-waiting"
        />
      ) : next ? (
        <FigureBox
          label="Next payment"
          value={next.amount ? priceText(next.amount) : THE_REST}
          note={`Due ${formatNearDay(next.dueDate, new Date())}, ${next.name}`}
          testID="budget-next"
        />
      ) : null}
      {costs ? <MarginBox costs={costs} /> : null}
    </Row>
  );
}
