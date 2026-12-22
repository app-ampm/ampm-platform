import { useState, type ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";

import { useAccount } from "@ampm/api-client";
import type { AccountContactView, AccountDetailView } from "@ampm/core";
import { QueryErrorState, Screen, Skeleton, Stack } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";

import { AccountContactSheet, type ContactTarget } from "./account-contact-sheet";
import { AccountDetailContent, type AccountActions } from "./account-detail-content";
import { AccountDetailsSheet } from "./account-details-sheet";
import { AccountHeader } from "./account-header";
import { RecordPaymentSheet } from "./record-payment-sheet";
import { RemoveContactConfirm } from "./remove-contact-confirm";
import { useAccountPermissions, type AccountPermissions } from "./use-account-permissions";
import { useCanRecordPayment } from "./use-can-record-payment";
import { useSolePendingSubscription } from "./use-pending-subscription";

function DetailLoading() {
  return (
    <Stack gap={4.5} testID="account-detail-loading">
      <Skeleton className="h-56 w-full rounded-3xl" />
      <Skeleton className="h-40 w-full rounded-3xl" />
    </Stack>
  );
}

interface BodyProps {
  readonly accountId: string;
  readonly account: UseQueryResult<AccountDetailView>;
  readonly permissions: AccountPermissions;
  readonly actions: AccountActions;
}

function AccountDetailBody({ accountId, account, permissions, actions }: BodyProps) {
  const goToSignIn = useGoToSignIn();
  if (account.isPending) return <DetailLoading />;
  if (account.isError) {
    return (
      <QueryErrorState
        error={account.error}
        onRetry={() => void account.refetch()}
        onSignIn={goToSignIn}
        signIn={{
          title: "Sign in to view this client",
          description: "Your session has ended. Sign in again to continue.",
        }}
        notFound={{ title: "Client not found", description: "It may have been removed." }}
      />
    );
  }
  return (
    <AccountDetailContent
      accountId={accountId}
      account={account.data}
      permissions={permissions}
      actions={actions}
    />
  );
}

/**
 * The hub's sheets and what each is open on. Held above the header and the columns, with the sheets
 * outside both: whichever opens one, and whatever width the window takes while it is open, the sheet
 * and its typed values stay. An edit sheet keeps the record as it was when opened, so a background
 * refresh never resets what is being typed.
 */
function useHubSheets() {
  const [payingSubscriptionId, setPayingSubscriptionId] = useState<string | null>(null);
  const [editingDetails, setEditingDetails] = useState<AccountDetailView | null>(null);
  const [contactTarget, setContactTarget] = useState<ContactTarget | null>(null);
  const [removing, setRemoving] = useState<AccountContactView | null>(null);
  return {
    payingSubscriptionId,
    setPayingSubscriptionId,
    editingDetails,
    setEditingDetails,
    contactTarget,
    setContactTarget,
    removing,
    askToRemove: (contact: AccountContactView): void => {
      setContactTarget(null);
      setRemoving(contact);
    },
    closeRemove: (): void => setRemoving(null),
  };
}

type HubSheets = ReturnType<typeof useHubSheets>;

function AccountHubSheets({
  accountId,
  account,
  permissions,
  sheets,
}: {
  readonly accountId: string;
  readonly account: AccountDetailView | undefined;
  readonly permissions: AccountPermissions;
  readonly sheets: HubSheets;
}) {
  const details = sheets.editingDetails ?? account;
  return (
    <>
      <RecordPaymentSheet
        subscriptionId={sheets.payingSubscriptionId}
        onClose={() => sheets.setPayingSubscriptionId(null)}
      />
      {details ? (
        <AccountDetailsSheet
          account={details}
          open={sheets.editingDetails !== null}
          onClose={() => sheets.setEditingDetails(null)}
        />
      ) : null}
      <AccountContactSheet
        accountId={accountId}
        target={sheets.contactTarget}
        permissions={permissions}
        onClose={() => sheets.setContactTarget(null)}
        onRemove={sheets.askToRemove}
      />
      <RemoveContactConfirm
        accountId={accountId}
        contact={sheets.removing}
        onClose={sheets.closeRemove}
      />
    </>
  );
}

export interface AccountDetailScreenProps {
  readonly accountId: string;
  readonly tabBar?: ReactNode;
}

/** The hub's actions for the reader: each opens its sheet, or is undefined when the role may not. */
function hubActions(
  sheets: HubSheets,
  permissions: AccountPermissions,
  canRecordPayment: boolean,
): AccountActions {
  return {
    onRecordPayment: canRecordPayment ? sheets.setPayingSubscriptionId : undefined,
    onEditContact: permissions.canEdit
      ? (contact) => sheets.setContactTarget({ contact })
      : undefined,
    onAddContact: permissions.canAddContact ? () => sheets.setContactTarget({}) : undefined,
  };
}

/**
 * One client account (Admin-Account, TW-13): the header with Edit details, and Record payment while one
 * subscription waits, over everything the team keeps on the client. Sales and the Super Admin keep the
 * details and contacts up to date (add, edit, invite, remove one without a sign-in); every reader sees
 * only what their role may, and the server decides the same way.
 *
 *   <AccountDetailScreen accountId={id} tabBar={<AppTabBar />} />
 */
export function AccountDetailScreen({ accountId, tabBar }: AccountDetailScreenProps) {
  const back = useBackTo("/leads/accounts");
  const account = useAccount(accountId);
  const pendingSubscriptionId = useSolePendingSubscription(accountId);
  const permissions = useAccountPermissions();
  const sheets = useHubSheets();
  const actions = hubActions(sheets, permissions, useCanRecordPayment());
  const editDetails = account.data ? () => sheets.setEditingDetails(account.data) : undefined;
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <AccountHeader
          account={account.data}
          pendingSubscriptionId={pendingSubscriptionId}
          onRecordPayment={actions.onRecordPayment}
          onEditDetails={permissions.canEdit ? editDetails : undefined}
          onBack={back}
        />
      }
    >
      <AccountDetailBody
        accountId={accountId}
        account={account}
        permissions={permissions}
        actions={actions}
      />
      <AccountHubSheets
        accountId={accountId}
        account={account.data}
        permissions={permissions}
        sheets={sheets}
      />
    </Screen>
  );
}
