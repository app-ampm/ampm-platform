import { clientAmount, type PlanPublicView, type SubscriptionView } from "@ampm/core";
import { Card, MoneyText, Stack, Text } from "@ampm/ui";

import { activationSourceLabel, subscriptionStatusNote, termDay } from "./subscriptions.format";

function Fact({ label, value }: { readonly label: string; readonly value: string }) {
  return (
    <Stack gap={1}>
      <Text variant="label" tone="muted">
        {label}
      </Text>
      <Text variant="body">{value}</Text>
    </Stack>
  );
}

/** Why it was paused or cancelled, when it was: staff only (INTERNAL), never shown to the client. */
function Reasons({ subscription }: { readonly subscription: SubscriptionView }) {
  return (
    <>
      {subscription.suspendedAt ? (
        <Fact
          label="Paused"
          value={`${termDay(subscription.suspendedAt)} · ${subscription.suspendReason ?? "No reason given"}`}
        />
      ) : null}
      {subscription.cancelledAt ? (
        <Fact
          label="Cancelled"
          value={`${termDay(subscription.cancelledAt)} · ${subscription.cancelReason ?? "No reason given"}`}
        />
      ) : null}
    </>
  );
}

export interface SubscriptionFactsProps {
  readonly subscription: SubscriptionView;
  readonly plan: PlanPublicView | undefined;
}

/**
 * The subscription's state (TW-14 "Regions"): what its status means and what the client sees, the
 * plan and its price, the term, how it was activated, and why it was paused or cancelled.
 */
export function SubscriptionFacts({ subscription, plan }: SubscriptionFactsProps) {
  return (
    <Stack gap={2} testID="subscription-facts">
      <Text variant="heading">Details</Text>
      <Card padding="sm">
        <Stack gap={3}>
          <Text variant="body" tone="body" testID="subscription-status-note">
            {subscriptionStatusNote(subscription.status)}
          </Text>
          {plan ? (
            <Stack gap={1}>
              <Text variant="label" tone="muted">
                Plan
              </Text>
              <Text variant="body">{plan.name}</Text>
              <MoneyText amount={clientAmount(plan.price.minor)} />
            </Stack>
          ) : null}
          <Fact label="Starts" value={termDay(subscription.startsAt)} />
          <Fact label="Ends" value={termDay(subscription.endsAt)} />
          {subscription.trialEndsAt ? (
            <Fact label="Trial ends" value={termDay(subscription.trialEndsAt)} />
          ) : null}
          <Fact label="Activation" value={activationSourceLabel(subscription.activationSource)} />
          <Reasons subscription={subscription} />
        </Stack>
      </Card>
    </Stack>
  );
}
