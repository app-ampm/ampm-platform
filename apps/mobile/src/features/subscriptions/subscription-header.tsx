import type { SubscriptionView } from "@ampm/core";
import { Button, Row, ScreenHeader, StatusChip } from "@ampm/ui";

import {
  subscriptionStatusLabel,
  subscriptionStatusTone,
} from "@/features/accounts/accounts.format";

import type { SubscriptionActions } from "./subscription-actions";
import type { SubscriptionChange } from "./subscription-change-sheet";

interface ActionsProps {
  readonly actions: SubscriptionActions;
  readonly onRecordPayment: () => void;
  readonly onChange: (change: SubscriptionChange) => void;
}

/**
 * The record's actions, the one gold action first: Record payment on an unpaid order, else Resume on
 * a paused plan. Extend and Pause are secondary, Cancel the quietest, as it cannot be undone.
 */
function HeaderActions({ actions, onRecordPayment, onChange }: ActionsProps) {
  return (
    <Row gap={2} wrap>
      {actions.canRecordPayment ? (
        <Button icon="receipt" onPress={onRecordPayment} testID="subscription-record-payment">
          Record payment
        </Button>
      ) : null}
      {actions.canResume ? (
        <Button onPress={() => onChange("resume")} testID="subscription-resume">
          Resume
        </Button>
      ) : null}
      {actions.canExtend ? (
        <Button variant="secondary" onPress={() => onChange("extend")} testID="subscription-extend">
          Extend
        </Button>
      ) : null}
      {actions.canSuspend ? (
        <Button
          variant="secondary"
          onPress={() => onChange("suspend")}
          testID="subscription-suspend"
        >
          Pause
        </Button>
      ) : null}
      {actions.canCancel ? (
        <Button variant="ghost" onPress={() => onChange("cancel")} testID="subscription-cancel">
          Cancel plan
        </Button>
      ) : null}
    </Row>
  );
}

export interface SubscriptionHeaderProps {
  readonly subscription: SubscriptionView | undefined;
  readonly planName: string | undefined;
  /** The client's name, for a reader who may open the client. */
  readonly accountName: string | undefined;
  readonly actions: SubscriptionActions;
  readonly onRecordPayment: () => void;
  readonly onChange: (change: SubscriptionChange) => void;
  readonly onBack: () => void;
}

const hasAny = (actions: SubscriptionActions): boolean => Object.values(actions).some(Boolean);

/** The subscription's header panel (T2): its plan, its status, whose it is, and what may be done. */
export function SubscriptionHeader(props: SubscriptionHeaderProps) {
  const { subscription, actions } = props;
  return (
    <ScreenHeader
      variant="panel"
      title={props.planName ?? "Subscription"}
      badge={
        subscription ? (
          <StatusChip
            label={subscriptionStatusLabel(subscription.status)}
            tone={subscriptionStatusTone(subscription.status)}
          />
        ) : undefined
      }
      subtitle={props.accountName}
      actions={
        subscription && hasAny(actions) ? (
          <HeaderActions
            actions={actions}
            onRecordPayment={props.onRecordPayment}
            onChange={props.onChange}
          />
        ) : undefined
      }
      onBack={props.onBack}
      testID="subscription-header"
    />
  );
}
