import { useState, type ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";

import {
  useMe,
  useStaffAccess,
  useSubscriptionReport,
  type CursorListResult,
} from "@ampm/api-client";
import type { MeResponse, SubscriptionReportRow } from "@ampm/core";
import {
  EmptyState,
  QueryErrorState,
  Screen,
  ScreenHeader,
  Stack,
  useLayoutAt,
  type PageLink,
} from "@ampm/ui";

import { BooksDoor } from "@/features/books/books-door";
import { ReportsDoor } from "@/features/reports/reports-door";
import { OwedDoor } from "@/features/wedding-payments/owed-door";
import { useGoToSignIn } from "@/navigation/sign-in";
import { usePageLink } from "@/navigation/use-page-link";

import { RecordPaymentSheet } from "../accounts/record-payment-sheet";
import { useCanRecordPayment } from "../accounts/use-can-record-payment";
import { RowsLoading } from "../admin/rows-loading";
import { FinanceActions } from "./finance-actions";
import { FinancePayments } from "./finance-payments";
import { FinanceSubscriptions } from "./finance-subscriptions";
import type { FinanceTab } from "./finance-tab";
import { financeTabStatus, recordingSubject } from "./finance.format";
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

interface BodyProps {
  readonly me: UseQueryResult<MeResponse>;
  readonly canRun: boolean;
  readonly canReadLedger: boolean;
  readonly tab: FinanceTab;
  readonly onTab: (tab: FinanceTab) => void;
  readonly report: CursorListResult<SubscriptionReportRow>;
  readonly selected: SubscriptionReportRow | undefined;
  readonly onSelect: (subscriptionId: string) => void;
  readonly linkTo: (subscriptionId: string) => PageLink;
}

function FinanceBody({ me, canRun, canReadLedger, tab, onSelect, selected, ...rest }: BodyProps) {
  const goToSignIn = useGoToSignIn();
  if (me.isPending) return <RowsLoading testID="finance-me-loading" />;
  // A failed /me is a session or network problem, not a refusal: offer sign-in and retry.
  if (me.isError) {
    return (
      <QueryErrorState
        error={me.error}
        onRetry={() => void me.refetch()}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to see the payments" }}
      />
    );
  }
  if (!canRun) {
    return (
      <EmptyState
        title="Not for your role"
        description="Payments are for Finance, Sales and the Super Admin."
        testID="finance-forbidden"
      />
    );
  }
  return (
    <Stack gap={5}>
      <FinanceSubscriptions
        {...rest}
        tab={tab}
        selectedId={selected?.subscriptionId}
        onSelect={onSelect}
      />
      {/* Sales reads what clients owe but not the ledger: it is left out, not greyed out (W-5). */}
      {canReadLedger ? <FinancePayments /> : null}
    </Stack>
  );
}

export interface FinanceScreenProps {
  readonly tabBar?: ReactNode;
  /** The view it opens on (the `tab` search param; the home page's card opens Ends soon). */
  readonly initialTab?: FinanceTab;
}

/** The screen's state: the view, the plan picked in it, the report and the open record sheet. */
function useFinanceScreen(initialTab: FinanceTab) {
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
      canRecord: canRun && canRecord && tab === "awaiting",
      selected,
      onRecord: setRecording,
    },
    recording,
    setRecording,
  };
}

/**
 * Payments (Admin-Payments, TW-80, D-128): what clients owe and hold (the subscription report, §5.16),
 * then the money that has come in. Finance, Sales and the Super Admin may read the first; only Finance and
 * the Super Admin read the second and download the report. Record a payment opens the shared sheet for the
 * unpaid plan picked in the table, for whoever may record one (D-125).
 *
 *   <FinanceScreen tabBar={<AppTabBar />} />
 */
export function FinanceScreen({ tabBar, initialTab = "awaiting" }: FinanceScreenProps) {
  const isPhone = !useLayoutAt("md");
  const { body, actions, recording, setRecording } = useFinanceScreen(initialTab);
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <ScreenHeader
          title="Payments"
          subtitle="What clients owe, and what has come in"
          actions={<FinanceActions {...actions} />}
          testID="finance-header"
        />
      }
    >
      {isPhone ? <OwedDoor /> : null}
      {isPhone ? <ReportsDoor /> : null}
      {isPhone ? <BooksDoor /> : null}
      <FinanceBody {...body} />
      <RecordPaymentSheet
        subscriptionId={recording?.subscriptionId ?? null}
        subject={recording ? recordingSubject(recording) : undefined}
        onClose={() => setRecording(null)}
      />
    </Screen>
  );
}
