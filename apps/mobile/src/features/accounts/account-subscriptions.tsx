import { View } from "react-native";

import { useAccountSubscriptions, usePlans } from "@ampm/api-client";
import type { PlanPublicView, SubscriptionView } from "@ampm/core";
import { Button, ListItem, Section, SectionError, Skeleton, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { usePageLink } from "@/navigation/use-page-link";

import { planLine, planStanding } from "./accounts.format";
import { StatusMark } from "@/components/status-mark";
import { isAwaitingPayment } from "./use-pending-subscription";

const TITLE = "What they have with us";

const isRunning = ({ status }: SubscriptionView): boolean =>
  status === "active" || status === "expiring" || status === "trial";

/** The plan that matters now first: one that runs, else one waiting to be paid; the others as the API sends them. */
function currentFirst(items: readonly SubscriptionView[]): readonly SubscriptionView[] {
  const current = items.find(isRunning) ?? items.find(isAwaitingPayment);
  return current ? [current, ...items.filter(({ id }) => id !== current.id)] : items;
}

interface PlanRowProps {
  readonly subscription: SubscriptionView;
  readonly plan: PlanPublicView | undefined;
  /** Records its payment here, where the header cannot say which of several it means. */
  readonly onRecordPayment: ((subscriptionId: string) => void) | undefined;
}

/** One plan: its name, price and how it was paid, and where it stands. Opens the plan's own page (TW-14). */
function PlanRow({ subscription, plan, onRecordPayment }: PlanRowProps) {
  const link = usePageLink();
  const { id } = subscription;
  const name = plan?.name ?? "Plan";
  const line = planLine(subscription, plan);
  const standing = planStanding(subscription, new Date());
  return (
    <View testID={`subscription-${id}`}>
      <ListItem
        tone="plain"
        title={name}
        titleLines={2}
        subtitle={line}
        trailing={<StatusMark {...standing} />}
        showChevron
        {...link(`/leads/subscriptions/${id}`)}
        accessibilityLabel={[name, standing.label, line].join(", ")}
        testID={`open-subscription-${id}`}
      />
      {onRecordPayment && isAwaitingPayment(subscription) ? (
        <Button
          variant="secondary"
          size="sm"
          icon="receipt"
          onPress={() => onRecordPayment(id)}
          className="mb-3.5 self-start"
          testID={`record-payment-${id}`}
        >
          Record payment
        </Button>
      ) : null}
    </View>
  );
}

interface PlanRowsProps extends Pick<PlanRowProps, "onRecordPayment"> {
  readonly items: readonly SubscriptionView[];
  readonly plans: readonly PlanPublicView[];
}

function PlanRows({ items, plans, onRecordPayment }: PlanRowsProps) {
  if (items.length === 0) {
    return <Text tone="muted">Nothing yet. Their month shows here once they choose a plan.</Text>;
  }
  // One waiting plan is recorded from the header (useSolePendingSubscription); several each keep their own action here.
  const rowAction = items.filter(isAwaitingPayment).length > 1 ? onRecordPayment : undefined;
  return (
    <RowList>
      {currentFirst(items).map((subscription) => (
        <PlanRow
          key={subscription.id}
          subscription={subscription}
          plan={plans.find(({ id }) => id === subscription.planId)}
          onRecordPayment={rowAction}
        />
      ))}
    </RowList>
  );
}

export interface AccountSubscriptionsProps {
  readonly accountId: string;
  /**
   * Opens the record-payment sheet; offered here only while several plans wait. Undefined for a
   * reader who may not record a payment: none offers it.
   */
  readonly onRecordPayment: ((subscriptionId: string) => void) | undefined;
}

/**
 * The plans a client has or had (AClient's "What she has with us"), the one that matters now first: what each costs,
 * how it was paid and when it ends. A row opens the plan's page, with its days, dates and history.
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
    <Section title={TITLE} testID="account-subscriptions">
      {subscriptions.isPending ? (
        <Skeleton className="h-17 w-full rounded-md" />
      ) : (
        <PlanRows
          items={subscriptions.data.items}
          plans={plans.data?.items ?? []}
          onRecordPayment={onRecordPayment}
        />
      )}
      {plans.isError ? (
        <Text tone="muted" className="text-sm">
          Plan names and prices are unavailable right now.
        </Text>
      ) : null}
    </Section>
  );
}
