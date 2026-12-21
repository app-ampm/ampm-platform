import { View } from "react-native";
import { useRouter } from "expo-router";

import { useAccountSubscriptions, usePlans } from "@ampm/api-client";
import {
  capitalised,
  clientAmount,
  countWord,
  formatAmount,
  formatDay,
  type PlanPublicView,
  type SubscriptionView,
} from "@ampm/core";
import { Button, Row, SectionError, Skeleton, Stack, StatusChip, Text } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { Panel } from "@/components/panel";

import {
  activationSourceLabel,
  subscriptionStatusLabel,
  subscriptionStatusTone,
} from "./accounts.format";
import { SubscriptionNow } from "./subscription-now";
import { isAwaitingPayment } from "./use-pending-subscription";

const TITLE = "Hotel discovery";

interface PlansProps {
  readonly plans: readonly PlanPublicView[];
  readonly onRecordPayment: ((subscriptionId: string) => void) | undefined;
}

/** The subscription that matters now: one that runs, else one waiting to be paid, else the newest. */
function currentOf(items: readonly SubscriptionView[]): SubscriptionView | undefined {
  const isRunning = ({ status }: SubscriptionView): boolean =>
    status === "active" || status === "expiring" || status === "trial";
  return items.find(isRunning) ?? items.find(isAwaitingPayment) ?? items[0];
}

/** Opens one subscription's page (TW-14), and records its payment where the header cannot offer it. */
function SubscriptionActions({
  subscription,
  planName,
  onRecordPayment,
}: {
  readonly subscription: SubscriptionView;
  readonly planName: string | undefined;
  readonly onRecordPayment: ((subscriptionId: string) => void) | undefined;
}) {
  const router = useRouter();
  const { id } = subscription;
  return (
    <Row gap={2.5} wrap>
      <Button
        variant="secondary"
        size="sm"
        onPress={() => router.push(`/leads/subscriptions/${id}`)}
        accessibilityLabel={`Open the ${planName ?? "plan"} subscription`}
        testID={`open-subscription-${id}`}
      >
        Dates and history
      </Button>
      {onRecordPayment && isAwaitingPayment(subscription) ? (
        <Button
          variant="highlight"
          size="sm"
          icon="receipt"
          onPress={() => onRecordPayment(id)}
          testID={`record-payment-${id}`}
        >
          Record payment
        </Button>
      ) : null}
    </Row>
  );
}

/** A subscription beside the current one: its plan, price, where it stands and its own buttons. */
function OtherSubscription({
  subscription,
  plan,
  onRecordPayment,
}: {
  readonly subscription: SubscriptionView;
  readonly plan: PlanPublicView | undefined;
  readonly onRecordPayment: ((subscriptionId: string) => void) | undefined;
}) {
  return (
    <View
      className="gap-2.5 border-t border-subtle pt-3"
      testID={`subscription-${subscription.id}`}
    >
      <Row gap={3}>
        <View className="min-w-0 flex-1">
          <Text weight="extrabold">{plan?.name ?? "Plan"}</Text>
          <Text tone="muted" className="text-md">
            {`From ${formatDay(subscription.startsAt ?? subscription.createdAt)}`}
          </Text>
        </View>
        <StatusChip
          label={subscriptionStatusLabel(subscription.status)}
          tone={subscriptionStatusTone(subscription.status)}
          size="sm"
        />
      </Row>
      <SubscriptionActions
        subscription={subscription}
        planName={plan?.name}
        onRecordPayment={onRecordPayment}
      />
    </View>
  );
}

/** What it costs, how it was paid and how many came before it, beside the days left. */
function factsOf(
  subscription: SubscriptionView,
  plan: PlanPublicView | undefined,
  before: number,
): readonly FactRow[] {
  const price = plan ? formatAmount(clientAmount(plan.price.minor)) : null;
  return [
    ...(price ? [{ key: "price", label: "Price", value: price }] : []),
    { key: "paid", label: "Paid", value: activationSourceLabel(subscription.activationSource) },
    {
      key: "before",
      label: "Before this",
      value: before === 0 ? "None" : capitalised(countWord(before)),
    },
  ];
}

/** The current subscription large, then the others under a line each. */
function Subscriptions({
  items,
  plans,
  onRecordPayment,
}: PlansProps & { readonly items: readonly SubscriptionView[] }) {
  const current = currentOf(items);
  if (!current) {
    return <Text tone="muted">Nothing yet. Their month shows here once they choose a plan.</Text>;
  }
  const planOf = (planId: string) => plans.find((plan) => plan.id === planId);
  const plan = planOf(current.planId);
  // One waiting subscription is recorded from the header (useSolePendingSubscription); several each
  // keep their own action here.
  const rowAction = items.filter(isAwaitingPayment).length > 1 ? onRecordPayment : undefined;
  return (
    <Stack gap={4}>
      <View className="gap-4" testID={`subscription-${current.id}`}>
        <View className="gap-4 md:flex-row md:items-start md:gap-7">
          <View className="md:flex-1">
            <SubscriptionNow subscription={current} plan={plan} />
          </View>
          <FactRows items={factsOf(current, plan, items.length - 1)} className="md:flex-1" />
        </View>
        <SubscriptionActions
          subscription={current}
          planName={plan?.name}
          onRecordPayment={rowAction}
        />
      </View>
      {items
        .filter(({ id }) => id !== current.id)
        .map((subscription) => (
          <OtherSubscription
            key={subscription.id}
            subscription={subscription}
            plan={planOf(subscription.planId)}
            onRecordPayment={rowAction}
          />
        ))}
    </Stack>
  );
}

export interface AccountSubscriptionsProps {
  readonly accountId: string;
  /**
   * Opens the record-payment sheet; offered here only while several subscriptions wait. Undefined for a
   * reader who may not record a payment: none offers it.
   */
  readonly onRecordPayment: ((subscriptionId: string) => void) | undefined;
}

/**
 * The client's month of hotel discovery (Admin-Account): the days left or where it stands, its dates and
 * price, the way to its history, and the ones before it.
 *
 *   <AccountSubscriptions accountId={id} onRecordPayment={openPaymentSheet} />
 */
export function AccountSubscriptions({ accountId, onRecordPayment }: AccountSubscriptionsProps) {
  const subscriptions = useAccountSubscriptions(accountId);
  const plans = usePlans();
  // A failed sub-query is shown (offline / retryable), but a refused one (403/404) hides the section:
  // a staff sub-role without subscriptions.read sees nothing here rather than a forever-refused retry.
  if (subscriptions.isError) {
    return (
      <SectionError
        title={TITLE}
        error={subscriptions.error}
        onRetry={() => void subscriptions.refetch()}
      />
    );
  }
  return (
    <Panel title={TITLE} testID="account-subscriptions">
      {subscriptions.isPending ? (
        <Skeleton className="h-28 w-full" />
      ) : (
        <Subscriptions
          items={subscriptions.data.items}
          plans={plans.data?.items ?? []}
          onRecordPayment={onRecordPayment}
        />
      )}
      {plans.isError ? (
        <Text tone="muted" className="text-md">
          Plan names and prices are unavailable right now.
        </Text>
      ) : null}
    </Panel>
  );
}
