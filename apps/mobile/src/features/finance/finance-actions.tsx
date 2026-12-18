import { useRouter } from "expo-router";

import type { SubscriptionReportRow } from "@ampm/core";
import { Button } from "@ampm/ui";

export interface FinanceActionsProps {
  /** Finance and the Super Admin, who read the ledger, open reconciliation (TW-80, D-239). */
  readonly canReconcile: boolean;
  /** Super Admin and Finance export the report (§5.16); Sales may only run it. */
  readonly canExport: boolean;
  readonly exporting: boolean;
  readonly onExport: () => void;
  /** On the Awaiting payment tab, to whoever may record a payment (D-125). */
  readonly canRecord: boolean;
  /** The awaiting subscription picked in the table, which Record payment acts on. */
  readonly selected: SubscriptionReportRow | undefined;
  readonly onRecord: (row: SubscriptionReportRow) => void;
}

/** The gold Record payment, acting on the awaiting subscription picked in the table. */
function RecordAction({ selected, onRecord }: Pick<FinanceActionsProps, "selected" | "onRecord">) {
  return (
    <Button
      size="sm"
      disabled={!selected}
      onPress={() => {
        if (selected) onRecord(selected);
      }}
      accessibilityHint={
        selected ? `Records a payment for ${selected.accountName}` : "Pick a subscription first"
      }
      testID="finance-record-payment"
    >
      Record payment
    </Button>
  );
}

function ReconcileAction() {
  const router = useRouter();
  return (
    <Button
      variant="secondary"
      size="sm"
      icon="refresh"
      onPress={() => router.push("/finance/reconciliation")}
      testID="finance-reconciliation"
    >
      Reconciliation
    </Button>
  );
}

/**
 * T11's header actions: Reconciliation and Export, outlined, then the gold Record payment, at the
 * header's right from 768 and wrapping under the title on a phone. Any may be absent for the role or
 * the tab.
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
          Export
        </Button>
      ) : null}
      {canRecord ? <RecordAction selected={selected} onRecord={onRecord} /> : null}
    </>
  );
}
