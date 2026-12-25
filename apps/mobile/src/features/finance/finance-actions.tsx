import type { SubscriptionReportRow } from "@ampm/core";
import { Button } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

export interface FinanceActionsProps {
  /** Finance and the Super Admin, who read the payments, check them against the bank (TW-80, D-239). */
  readonly canReconcile: boolean;
  /** Super Admin and Finance download the report (§5.16); Sales may only read it. */
  readonly canExport: boolean;
  readonly exporting: boolean;
  readonly onExport: () => void;
  /** On the Not paid yet view, to whoever may record a payment (D-125). */
  readonly canRecord: boolean;
  /** The unpaid plan picked in the table, which Record a payment acts on. */
  readonly selected: SubscriptionReportRow | undefined;
  readonly onRecord: (row: SubscriptionReportRow) => void;
}

/**
 * The gold Record a payment, acting on the unpaid plan picked in the table.
 *
 *   <RecordAction selected={row} onRecord={openSheet} />
 */
export function RecordAction({
  selected,
  onRecord,
}: Pick<FinanceActionsProps, "selected" | "onRecord">) {
  return (
    <Button
      icon="plus"
      disabled={!selected}
      onPress={() => {
        if (selected) onRecord(selected);
      }}
      accessibilityHint={
        selected ? `Records a payment from ${selected.accountName}` : "Pick who paid first"
      }
      testID="finance-record-payment"
    >
      Record a payment
    </Button>
  );
}

function ReconcileAction() {
  const link = usePageLink();
  return (
    <Button
      variant="secondary"
      size="sm"
      icon="refresh"
      {...link("/finance/reconciliation")}
      testID="finance-reconciliation"
    >
      Check against the bank
    </Button>
  );
}

/**
 * The buttons of Payments (Admin-Payments): Check against the bank and Download, outlined, then the gold
 * Record a payment, at the right of the title from 768 and under it on a phone. Any may be missing for the
 * role or the view.
 *
 *   <FinanceActions canReconcile canExport exporting={false} onExport={download} canRecord={false} … />
 */
export function FinanceActions({
  canReconcile,
  canExport,
  exporting,
  onExport,
  canRecord,
  selected,
  onRecord,
}: FinanceActionsProps) {
  if (!canReconcile && !canExport && !canRecord) return null;
  return (
    <>
      {canReconcile ? <ReconcileAction /> : null}
      {canExport ? (
        <Button
          variant="secondary"
          size="sm"
          icon="download"
          loading={exporting}
          onPress={onExport}
          testID="finance-export"
        >
          Download
        </Button>
      ) : null}
      {canRecord ? <RecordAction selected={selected} onRecord={onRecord} /> : null}
    </>
  );
}
