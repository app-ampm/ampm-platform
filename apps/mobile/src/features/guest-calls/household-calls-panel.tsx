import { useState } from "react";

import { useHouseholdCalls } from "@ampm/api-client";
import { formatDay, type Household } from "@ampm/core";
import { Button, Section, Text, useLayoutAt } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { PartGate } from "@/components/part-gate";
import { useGuestPermissions } from "@/features/guests/use-guest-permissions";

import { CallSheet } from "./call-sheet";
import { callLines } from "./guest-calls.format";

export interface HouseholdCallsPanelProps {
  readonly household: Household;
}

function WriteCall({ household: { id, name, projectId } }: HouseholdCallsPanelProps) {
  const [isWriting, setWriting] = useState(false);
  return (
    <>
      <Button
        variant="link"
        size="sm"
        onPress={() => setWriting(true)}
        testID="household-call-write"
      >
        Write down a call
      </Button>
      <CallSheet
        projectId={projectId}
        home={isWriting ? { id, name } : null}
        onClose={() => setWriting(false)}
      />
    </>
  );
}

/**
 * On a household's page (TW-51): every call to it, the last first, and the way to write one down. Drawn, and asked for,
 * only for whoever may read it.
 *
 *   {calls.canRead ? <HouseholdCallsPanel household={household} /> : null}
 */
export function HouseholdCallsPanel({ household }: HouseholdCallsPanelProps) {
  const { calls: may } = useGuestPermissions();
  const calls = useHouseholdCalls(household.projectId, household.id);
  const isPhone = !useLayoutAt("md");
  const now = new Date();
  return (
    <PartGate title="Calls" query={calls} testID="household-calls" isPlain>
      {({ items }) => (
        <Section
          title="Calls"
          trailing={may.canWrite ? <WriteCall household={household} /> : undefined}
          testID="household-calls"
        >
          {items.length === 0 ? (
            <Text tone="muted">Nobody called them yet.</Text>
          ) : (
            <FactRows
              isStacked={isPhone}
              items={items.map((call) => ({
                key: call.id,
                label: formatDay(call.calledAt),
                ...callLines(call, now),
              }))}
            />
          )}
        </Section>
      )}
    </PartGate>
  );
}
