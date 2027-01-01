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
  readonly onBack: () => void;
}

/**
 * The client page's header (AClient): the name, with its status only where it is not simply active, the couple and
 * since when they are a client. Record payment is its one gold action, while one plan waits to be paid and the reader
 * may record it.
 *
 *   <AccountHeader account={account.data} pendingSubscriptionId={id} onRecordPayment={open} onBack={back} />
 */
export function AccountHeader(props: AccountHeaderProps) {
  const { account, pendingSubscriptionId, onRecordPayment, onBack } = props;
  const recordId = account && onRecordPayment ? pendingSubscriptionId : null;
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
      actions={
        recordId === null ? undefined : (
          <Button
            icon="receipt"
            onPress={() => onRecordPayment?.(recordId)}
            testID={`record-payment-${recordId}`}
          >
            Record payment
          </Button>
        )
      }
      onBack={onBack}
      backLabel="Clients"
      testID="account-header"
    />
  );
}
