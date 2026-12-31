import { Button, Row, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

import type { SubscriptionActions } from "./subscription-actions";
import type { SubscriptionChange } from "./subscription-change-sheet";

export interface SubscriptionChangesProps {
  readonly actions: SubscriptionActions;
  readonly onChange: (change: SubscriptionChange) => void;
}

/** What takes the plan away from the client, for a while or for good. */
function TakeAway({ actions, onChange }: SubscriptionChangesProps) {
  if (!actions.canSuspend && !actions.canCancel) return null;
  return (
    <Row gap={2.5} wrap>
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
        <Button variant="secondary" onPress={() => onChange("cancel")} testID="subscription-cancel">
          Cancel the plan
        </Button>
      ) : null}
    </Row>
  );
}

/**
 * What may change a plan that runs (AClientPlan's "Change it"): more days, a pause, cancelling it, decided as the
 * server decides. Each asks for its reason before anything happens. Nothing for a reader who may change nothing.
 *
 *   <SubscriptionChanges actions={actions} onChange={openChange} />
 */
export function SubscriptionChanges({ actions, onChange }: SubscriptionChangesProps) {
  const { canExtend, canSuspend, canCancel, canRecordPayment, canResume } = actions;
  if (!canExtend && !canSuspend && !canCancel) return null;
  // The header's own action comes first: a payment to record, a paused plan to resume.
  const isQuiet = canRecordPayment || canResume;
  return (
    <Panel title="Change it" testID="subscription-changes">
      <Text className="text-md">
        Every change needs a reason. It’s kept with your name, and the client never sees it.
      </Text>
      {canExtend ? (
        <Button
          variant={isQuiet ? "secondary" : "primary"}
          size="lg"
          fullWidth
          onPress={() => onChange("extend")}
          className="mt-1"
          testID="subscription-extend"
        >
          Add days
        </Button>
      ) : null}
      <TakeAway actions={actions} onChange={onChange} />
    </Panel>
  );
}
