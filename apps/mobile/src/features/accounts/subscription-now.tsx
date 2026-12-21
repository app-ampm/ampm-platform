import { View } from "react-native";

import { formatDay, formatDayRange, type PlanPublicView, type SubscriptionView } from "@ampm/core";
import { ProgressBar, StatusChip, Text } from "@ampm/ui";

import { daysLeftLabel, planShareLeft } from "../portal/plan-status.format";

import { subscriptionStatusLabel, subscriptionStatusTone } from "./accounts.format";

const RUNNING: readonly SubscriptionView["status"][] = ["active", "expiring", "trial"];

const capital = (words: string): string => words.charAt(0).toUpperCase() + words.slice(1);

/** "29 days left" while it runs, else where it stands: "Not paid yet", "Ended". */
function standing(subscription: SubscriptionView, now: Date): string {
  const left = RUNNING.includes(subscription.status) ? daysLeftLabel(subscription, now) : null;
  return left ? capital(left) : subscriptionStatusLabel(subscription.status);
}

/** "Open from 6 Nov to 5 Dec 2026", or when it was ordered while nobody has paid. */
function termLine(subscription: SubscriptionView): string {
  const { startsAt, endsAt, createdAt } = subscription;
  if (!startsAt) return `Ordered ${formatDay(createdAt)}`;
  if (!endsAt) return `Open since ${formatDay(startsAt)}`;
  return formatDayRange(startsAt.slice(0, 10), endsAt.slice(0, 10));
}

export interface SubscriptionNowProps {
  readonly subscription: SubscriptionView;
  readonly plan: PlanPublicView | undefined;
}

/**
 * Where a client's subscription stands, large (Admin-Account's "Hotel discovery"): the days left over
 * the bar of what is left, or that it is unpaid, paused or over, with its dates and the plan's name.
 *
 *   <SubscriptionNow subscription={current} plan={plan} />
 */
export function SubscriptionNow({ subscription, plan }: SubscriptionNowProps) {
  const now = new Date();
  const isRunning = RUNNING.includes(subscription.status);
  const share = isRunning ? planShareLeft(subscription, now) : null;
  return (
    <View className="min-w-0 gap-1">
      <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1">
        <Text variant="heading" accessibilityRole="none" className="text-3xl">
          {standing(subscription, now)}
        </Text>
        {subscription.status === "active" || !isRunning ? null : (
          <StatusChip
            label={subscriptionStatusLabel(subscription.status)}
            tone={subscriptionStatusTone(subscription.status)}
            size="sm"
          />
        )}
      </View>
      <Text tone="muted">{[plan?.name, termLine(subscription)].filter(Boolean).join(", ")}</Text>
      {share === null ? null : (
        <ProgressBar
          value={share}
          size="lg"
          label="Time left"
          valueText={standing(subscription, now)}
          className="mt-3"
        />
      )}
    </View>
  );
}
