import type { SubscriptionView } from "@ampm/core";
import { Button, ScreenHeader, StatusChip } from "@ampm/ui";

import {
  subscriptionStatusLabel,
  subscriptionStatusTone,
} from "@/features/accounts/accounts.format";

import type { SubscriptionActions } from "./subscription-actions";

export interface SubscriptionHeaderProps {
  readonly subscription: SubscriptionView | undefined;
  readonly planName: string | undefined;
  /** The client's name, for a reader who may open the client. */
  readonly accountName: string | undefined;
  readonly actions: SubscriptionActions;
  readonly onRecordPayment: () => void;
  readonly onResume: () => void;
  readonly onBack: () => void;
}

/**
 * The subscription's header: its plan with where it stands, whose it is, and the one gold action when
 * there is one: Record payment on an unpaid order, or Resume on a paused plan. What changes a running
 * plan (more days, a pause, cancelling it) sits with its dates.
 *
 *   <SubscriptionHeader subscription={data} planName={name} accountName={client} actions={actions} … />
 */
export function SubscriptionHeader({
  subscription,
  planName,
  accountName,
  actions,
  onRecordPayment,
  onResume,
  onBack,
}: SubscriptionHeaderProps) {
  const isGold = subscription !== undefined && (actions.canRecordPayment || actions.canResume);
  return (
    <ScreenHeader
      title={planName ?? "Subscription"}
      badge={
        subscription ? (
          <StatusChip
            label={subscriptionStatusLabel(subscription.status)}
            tone={subscriptionStatusTone(subscription.status)}
          />
        ) : undefined
      }
      subtitle={accountName}
      actions={
        isGold ? (
          <>
            {actions.canRecordPayment ? (
              <Button icon="receipt" onPress={onRecordPayment} testID="subscription-record-payment">
                Record payment
              </Button>
            ) : null}
            {actions.canResume ? (
              <Button onPress={onResume} testID="subscription-resume">
                Resume
              </Button>
            ) : null}
          </>
        ) : undefined
      }
      onBack={onBack}
      testID="subscription-header"
    />
  );
}
