import { useState } from "react";

import { useRemoveHousehold } from "@ampm/api-client";
import type { Household } from "@ampm/core";
import { Button, ConfirmSheet, Row, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { peopleWords } from "./guests.format";

export interface RemoveHouseholdPanelProps {
  readonly household: Household;
  /** Once they are off the list: the page is theirs, so it leaves. */
  readonly onRemoved: () => void;
}

/**
 * Takes a household and everyone in it off the list, asking first.
 *
 *   <RemoveHouseholdPanel household={household} onRemoved={() => router.replace("/guests")} />
 */
export function RemoveHouseholdPanel({ household, onRemoved }: RemoveHouseholdPanelProps) {
  const [isAsking, setAsking] = useState(false);
  const remove = useRemoveHousehold(household.projectId);
  const send = useSheetChange(onRemoved);
  const { id, name, guests } = household;
  return (
    <Panel title="Take them off the list" tone="night" testID="household-remove">
      <Text tone="muted">
        For a household written down twice, or one that is not invited after all. If they only can’t
        come, keep them: that is an answer.
      </Text>
      <Row>
        <Button
          variant="secondary"
          size="sm"
          icon="trash"
          onPress={() => setAsking(true)}
          testID="household-remove-ask"
        >
          Take them off
        </Button>
      </Row>
      <ConfirmSheet
        open={isAsking}
        onClose={() => setAsking(false)}
        title={`Take ${name} off the list?`}
        description={`${peopleWords(guests.length)} in all. They are no longer asked to anything, and no count has them.`}
        confirmLabel="Take them off"
        destructive
        loading={remove.isPending}
        onConfirm={() =>
          send(remove, id, () => ({ title: `${name} is off the list`, tone: "success" }))
        }
        testID="household-remove-confirm"
      />
    </Panel>
  );
}
