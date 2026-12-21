import { clientAmount, type PlanPublicView, type SubscriptionView } from "@ampm/core";
import { Button, Callout, MoneyText, Row, Text } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { Panel } from "@/components/panel";
import { activationSourceLabel } from "@/features/accounts/accounts.format";
import { SubscriptionNow } from "@/features/accounts/subscription-now";

import type { SubscriptionActions } from "./subscription-actions";
import type { SubscriptionChange } from "./subscription-change-sheet";
import { subscriptionStatusNote, termDay } from "./subscriptions.format";

const NO_REASON = "No reason given";

/** The term and how it was activated, and why it was paused or cancelled (staff only, INTERNAL). */
function factsOf(subscription: SubscriptionView): readonly FactRow[] {
  const { startsAt, endsAt, trialEndsAt, suspendedAt, cancelledAt } = subscription;
  const facts: (FactRow | null)[] = [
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

interface ChangesProps {
  readonly actions: SubscriptionActions;
  readonly onChange: (change: SubscriptionChange) => void;
}

interface ChangeButton {
  readonly change: SubscriptionChange;
  readonly label: string;
  readonly variant: "secondary" | "destructive";
  readonly isAllowed: (actions: SubscriptionActions) => boolean;
}

const CHANGES: readonly ChangeButton[] = [
  {
    change: "extend",
    label: "Add days",
    variant: "secondary",
    isAllowed: ({ canExtend }) => canExtend,
  },
  {
    change: "suspend",
    label: "Pause it",
    variant: "secondary",
    isAllowed: ({ canSuspend }) => canSuspend,
  },
  {
    change: "cancel",
    label: "Cancel it",
    variant: "destructive",
    isAllowed: ({ canCancel }) => canCancel,
  },
];

/** What may change a running plan, decided as the server decides; nothing when nothing may. */
function Changes({ actions, onChange }: ChangesProps) {
  const allowed = CHANGES.filter(({ isAllowed }) => isAllowed(actions));
  if (allowed.length === 0) return null;
  return (
    <>
      <Row gap={2.5} wrap>
        {allowed.map(({ change, label, variant }) => (
          <Button
            key={change}
            variant={variant}
            size="sm"
            onPress={() => onChange(change)}
            testID={`subscription-${change}`}
          >
            {label}
          </Button>
        ))}
      </Row>
      <Callout
        kind="info"
        title="A change needs a reason. It’s kept in the history with your name."
      />
    </>
  );
}

export interface SubscriptionFactsProps extends ChangesProps {
  readonly subscription: SubscriptionView;
  readonly plan: PlanPublicView | undefined;
}

/**
 * The subscription (TW-14, after Admin-Account's "Hotel discovery"): the days left or where it stands and
 * what the client sees of it, its dates, how it was paid, and what may change it.
 *
 *   <SubscriptionFacts subscription={data} plan={plan} actions={actions} onChange={openChange} />
 */
export function SubscriptionFacts({
  subscription,
  plan,
  actions,
  onChange,
}: SubscriptionFactsProps) {
  return (
    <Panel
      title="Dates"
      trailing={
        plan ? (
          <MoneyText
            amount={clientAmount(plan.price.minor)}
            variant="body"
            className="font-sans-bold"
          />
        ) : undefined
      }
      testID="subscription-facts"
    >
      <SubscriptionNow subscription={subscription} plan={plan} />
      <Text testID="subscription-status-note">{subscriptionStatusNote(subscription.status)}</Text>
      <FactRows items={factsOf(subscription)} />
      <Changes actions={actions} onChange={onChange} />
    </Panel>
  );
}
