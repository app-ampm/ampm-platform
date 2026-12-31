import type { SubscriptionView } from "@ampm/core";
import { Button, ScreenHeader } from "@ampm/ui";

import type { SubscriptionActions } from "./subscription-actions";
import { planStandingLine } from "./subscriptions.format";

export interface SubscriptionHeaderProps {
  readonly subscription: SubscriptionView | undefined;
  /** The title until the client's name is there, or for a reader who may not have it. */
  readonly planName: string | undefined;
  /** The client's name, for a reader who may open the client. */
  readonly accountName: string | undefined;
  readonly actions: SubscriptionActions;
  readonly onRecordPayment: () => void;
  readonly onResume: () => void;
  readonly onBack: () => void;
}

/**
 * The plan page's header (AClientPlan): whose plan it is, how long it has left or where it stands, and the
 * one gold action when there is one: Record payment on an unpaid order, or Resume on a paused plan. What
 * changes a running plan (more days, a pause, cancelling it) has its own panel beside the dates.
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
      title={accountName ? `${accountName}’s plan` : (planName ?? "Subscription")}
      subtitle={subscription ? planStandingLine(subscription, new Date()) : undefined}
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
      backLabel={accountName ?? "Clients"}
      testID="subscription-header"
    />
  );
}
