import type { ReactNode } from "react";

import { Button, Screen, Stack, useLayoutAt } from "@ampm/ui";

import { TeamListHeader } from "@/components/team-list-header";

import { RecordPaymentSheet } from "../accounts/record-payment-sheet";
import { RecordAction } from "./finance-actions";
import { FinanceGate } from "./finance-gate";
import { FinancePayments } from "./finance-payments";
import { FinancePlans } from "./finance-plans";
import type { FinanceTab } from "./finance-tab";
import { recordingSubject } from "./finance.format";
import { useFinanceScreen, type FinanceState } from "./use-finance-screen";

export interface FinancePageProps {
  readonly tabBar?: ReactNode;
  readonly initialTab: FinanceTab;
}

type ActionsProps = FinanceState["actions"] & { readonly isWide: boolean };

/** A phone's row opens the record sheet itself, so only a desk, where a row is picked, has the gold button. */
function PlansActions({
  isWide,
  canExport,
  exporting,
  onExport,
  canRecord,
  ...rest
}: ActionsProps) {
  if (!canExport && !(isWide && canRecord)) return null;
  return (
    <>
      {canExport ? (
        <Button
          variant={isWide ? "secondary" : "night"}
          size={isWide ? "md" : "sm"}
          icon="download"
          accessibilityLabel={isWide ? undefined : "Download"}
          loading={exporting}
          onPress={onExport}
          testID="finance-export"
        >
          {isWide ? "Download" : undefined}
        </Button>
      ) : null}
      {isWide && canRecord ? (
        <RecordAction selected={rest.selected} onRecord={rest.onRecord} />
      ) : null}
    </>
  );
}

/**
 * The payments of clients' plans in the team's new look (D-363): which plans to show, whoever has not paid first, then
 * the money that has come in. The area's other pages are in the menu.
 *
 *   <FinancePage tabBar={<AppTabBar />} initialTab="awaiting" />
 */
export function FinancePage({ tabBar, initialTab }: FinancePageProps) {
  const isWide = useLayoutAt("md");
  const { body, actions, recording, setRecording } = useFinanceScreen(initialTab);
  const { canRun, canReadLedger, ...plans } = body;
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <TeamListHeader
          title="Plan payments"
          subtitle={canReadLedger ? "What clients owe, and what has come in" : "What clients owe"}
          actions={<PlansActions {...actions} isWide={isWide} />}
        />
      }
    >
      <FinanceGate canRun={canRun}>
        <Stack gap={8}>
          <FinancePlans {...plans} onRecord={actions.canRecord ? actions.onRecord : undefined} />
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
