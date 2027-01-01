import { useState } from "react";

import { useMe, useStaffAccess, useSubscriptionReport } from "@ampm/api-client";
import type { SubscriptionReportRow } from "@ampm/core";

import { usePageLink } from "@/navigation/use-page-link";

import { useCanRecordPayment } from "../accounts/use-can-record-payment";
import type { FinanceTab } from "./finance-tab";
import { financeTabStatus } from "./finance.format";
import { useReportExport } from "./use-report-export";

const REPORT_PERMISSION = "reports.subscription_status_payment_history.read";
const EXPORT_PERMISSION = "reports.subscription_status_payment_history.export";
const LEDGER_PERMISSION = "crm.payments.read";

/**
 * The unpaid plan Record a payment acts on: the one picked, while it is still unpaid, else the one that
 * has waited longest (the first row). None in the other views.
 */
function selectedAwaiting(
  tab: FinanceTab,
  rows: readonly SubscriptionReportRow[],
  pickedId: string | undefined,
): SubscriptionReportRow | undefined {
  if (tab !== "awaiting") return undefined;
  return rows.find((row) => row.subscriptionId === pickedId) ?? rows[0];
}

/**
 * What the plans' payments page holds: the view, the plan picked in it, the report and the open record sheet.
 *
 *   const { body, actions, recording, setRecording } = useFinanceScreen("awaiting");
 */
export function useFinanceScreen(initialTab: FinanceTab) {
  const me = useMe();
  const access = useStaffAccess();
  const canRun = access.holds(REPORT_PERMISSION);
  const canReadLedger = access.holds(LEDGER_PERMISSION);
  const canRecord = useCanRecordPayment();
  const [tab, setTab] = useState<FinanceTab>(initialTab);
  const [pickedId, setPickedId] = useState<string | undefined>(undefined);
  const link = usePageLink();
  const [recording, setRecording] = useState<SubscriptionReportRow | null>(null);
  const report = useSubscriptionReport({ status: financeTabStatus(tab) }, { enabled: canRun });
  const selected = selectedAwaiting(tab, report.items, pickedId);
  const reportExport = useReportExport();
  const canExport = access.holds(EXPORT_PERMISSION);
  return {
    body: {
      me,
      canRun,
      canReadLedger,
      tab,
      onTab: setTab,
      report,
      selected,
      onSelect: setPickedId,
      // Where a plan that is not waiting for its money can be paused (TW-14).
      linkTo: (id: string) => link(`/leads/subscriptions/${id}`),
    },
    actions: {
      canReconcile: canReadLedger,
      canExport,
      exporting: reportExport.exporting,
      onExport: () => reportExport.run(tab, financeTabStatus(tab)),
      // Nobody owes anything: nothing to record, and a grey button would not say why.
      canRecord:
        canRun && canRecord && tab === "awaiting" && (report.isPending || Boolean(selected)),
      selected,
      onRecord: setRecording,
    },
    recording,
    setRecording,
  };
}

export type FinanceState = ReturnType<typeof useFinanceScreen>;
