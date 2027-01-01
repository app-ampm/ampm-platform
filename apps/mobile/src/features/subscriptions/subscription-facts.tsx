import type { PlanPublicView, SubscriptionView } from "@ampm/core";
import { ProgressBar, Section, Stack, Text } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { activationSourceLabel } from "@/features/accounts/accounts.format";

import {
  planOffer,
  runningDaysUsed,
  subscriptionStatusNote,
  termDay,
} from "./subscriptions.format";

const NO_REASON = "No reason given";

/** The plan, its days and how it was activated, and why it was paused or cancelled (staff only, INTERNAL). */
function factsOf(
  subscription: SubscriptionView,
  plan: PlanPublicView | undefined,
): readonly FactRow[] {
  const { startsAt, endsAt, trialEndsAt, suspendedAt, cancelledAt } = subscription;
  const facts: (FactRow | null)[] = [
    plan ? { key: "plan", label: "Plan", value: planOffer(plan) } : null,
    { key: "starts", label: "Starts", value: termDay(startsAt) },
    { key: "ends", label: "Ends", value: termDay(endsAt) },
    trialEndsAt ? { key: "trial", label: "Trial ends", value: termDay(trialEndsAt) } : null,
    {
      key: "activation",
      label: "Paid",
      value: activationSourceLabel(subscription.activationSource),
    },
    suspendedAt
      ? {
          key: "paused",
          label: "Paused",
          value: termDay(suspendedAt),
          detail: subscription.suspendReason ?? NO_REASON,
        }
      : null,
    cancelledAt
      ? {
          key: "cancelled",
          label: "Cancelled",
          value: termDay(cancelledAt),
          detail: subscription.cancelReason ?? NO_REASON,
        }
      : null,
  ];
  return facts.filter((fact): fact is FactRow => fact !== null);
}

export interface SubscriptionFactsProps {
  readonly subscription: SubscriptionView;
  readonly plan: PlanPublicView | undefined;
}

/**
 * The plan itself (TW-14, AClientPlan's "Hotel discovery"): how many of its days are used while it runs, what the
 * client can open in it, its price and dates and how it was paid.
 *
 *   <SubscriptionFacts subscription={data} plan={plan} />
 */
export function SubscriptionFacts({ subscription, plan }: SubscriptionFactsProps) {
  const used = runningDaysUsed(subscription, new Date());
  return (
    <Section title={plan?.name ?? "The plan"} testID="subscription-facts">
      <Stack gap={2.5}>
        {used ? (
          <>
            <ProgressBar
              value={used.share}
              size="lg"
              tone="brand"
              label="Days of the plan"
              valueText={used.line}
            />
            <Text className="text-sm">{used.line}</Text>
          </>
        ) : null}
        <Text className="text-md" testID="subscription-status-note">
          {subscriptionStatusNote(subscription.status)}
        </Text>
      </Stack>
      <FactRows items={factsOf(subscription, plan)} />
    </Section>
  );
}
