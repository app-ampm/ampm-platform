import type { AccountDetailView } from "@ampm/core";
import { Button, ScreenHeader, StatusChip } from "@ampm/ui";

import { accountFactsLine, accountStatusLabel, accountStatusTone } from "./accounts.format";

export interface AccountHeaderProps {
  /** The loaded account; undefined while it loads or when it failed (the title reads "Client"). */
  readonly account: AccountDetailView | undefined;
  /** The one subscription awaiting payment, whose Record payment the header offers; null for none. */
  readonly pendingSubscriptionId: string | null;
  /** Opens the record-payment sheet; undefined for a reader who may not record one (no action). */
  readonly onRecordPayment: ((subscriptionId: string) => void) | undefined;
  /** Opens the edit-details sheet; undefined for a reader who may not edit the account. */
  readonly onEditDetails: (() => void) | undefined;
  readonly onBack: () => void;
}

/**
 * The client page's header (Admin-Account): the name with its status, the couple and since when they are
 * a client, and its actions: Edit details for a role that may edit, and Record payment, the one gold
 * action, while one subscription waits to be paid and the reader may record it.
 *
 *   <AccountHeader account={account.data} pendingSubscriptionId={id} onRecordPayment={open}
 *     onEditDetails={edit} onBack={back} />
 */
export function AccountHeader({
  account,
  pendingSubscriptionId,
  onRecordPayment,
  onEditDetails,
  onBack,
}: AccountHeaderProps) {
  const recordId = account && onRecordPayment ? pendingSubscriptionId : null;
  const editDetails = account ? onEditDetails : undefined;
  const actions = (
    <>
      {editDetails ? (
        <Button
          variant="secondary"
          size="sm"
          icon="edit"
          onPress={editDetails}
          testID="account-edit-details"
        >
          Edit details
        </Button>
      ) : null}
      {recordId !== null ? (
        <Button
          icon="receipt"
          onPress={() => onRecordPayment?.(recordId)}
          testID={`record-payment-${recordId}`}
        >
          Record payment
        </Button>
      ) : null}
    </>
  );
  return (
    <ScreenHeader
      title={account?.name ?? "Client"}
      badge={
        account && account.status !== "active" ? (
          <StatusChip
            label={accountStatusLabel(account.status)}
            tone={accountStatusTone(account.status)}
          />
        ) : undefined
      }
      subtitle={account ? accountFactsLine(account) : undefined}
      actions={recordId !== null || editDetails ? actions : undefined}
      onBack={onBack}
      testID="account-header"
    />
  );
}
