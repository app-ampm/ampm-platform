import { Screen, ScreenHeader, Stack, useLayoutAt } from "@ampm/ui";

import { BooksDoor } from "@/features/books/books-door";
import { ReportsDoor } from "@/features/reports/reports-door";
import { OwedDoor } from "@/features/wedding-payments/owed-door";

import { RecordPaymentSheet } from "../accounts/record-payment-sheet";
import { FinanceActions } from "./finance-actions";
import { FinanceGate } from "./finance-gate";
import { FinancePayments } from "./finance-payments";
import type { FinancePageProps } from "./finance-page";
import { FinanceSubscriptions } from "./finance-subscriptions";
import { recordingSubject } from "./finance.format";
import { useFinanceScreen } from "./use-finance-screen";

/**
 * Payments before the team's new look (Admin-Payments, TW-80, D-128): what clients owe and hold, then the money that
 * has come in, with the ways to the area's other pages.
 *
 *   <FinanceOldPage tabBar={<AppTabBar />} initialTab="awaiting" />
 */
export function FinanceOldPage({ tabBar, initialTab }: FinancePageProps) {
  const isPhone = !useLayoutAt("md");
  const { body, actions, recording, setRecording } = useFinanceScreen(initialTab);
  const { canRun, canReadLedger, selected, ...plans } = body;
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
      <FinanceGate canRun={canRun}>
        <Stack gap={5}>
          <FinanceSubscriptions {...plans} selectedId={selected?.subscriptionId} />
          {/* Sales reads what clients owe but not the ledger: it is left out, not greyed out (W-5). */}
          {canReadLedger ? <FinancePayments /> : null}
        </Stack>
      </FinanceGate>
      <RecordPaymentSheet
        subscriptionId={recording?.subscriptionId ?? null}
        subject={recording ? recordingSubject(recording) : undefined}
        onClose={() => setRecording(null)}
      />
    </Screen>
  );
}
