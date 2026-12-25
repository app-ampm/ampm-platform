import { useHouseholdReplies } from "@ampm/api-client";
import { formatDay, type Household } from "@ampm/core";
import { Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";
import { PartGate } from "@/components/part-gate";

import { replyLines } from "./replies.format";

export interface HouseholdRepliesPanelProps {
  readonly household: Household;
}

/**
 * Each time a household answered, the last first (Admin-Household's "So far", D-359): how, about how many of them, and
 * who wrote it down. Drawn, and asked for, only for whoever may read it.
 *
 *   {replyLog.canRead ? <HouseholdRepliesPanel household={household} /> : null}
 */
export function HouseholdRepliesPanel({ household }: HouseholdRepliesPanelProps) {
  const replies = useHouseholdReplies(household.projectId, household.id);
  return (
    <PartGate title="Their replies" query={replies} testID="household-replies">
      {({ items }) => (
        <Panel title="Their replies" testID="household-replies">
          {items.length === 0 ? (
            <Text tone="muted">No reply is written down yet.</Text>
          ) : (
            <FactRows
              items={items.map((reply) => ({
                key: reply.id,
                label: formatDay(reply.submittedAt),
                ...replyLines(reply),
              }))}
            />
          )}
        </Panel>
      )}
    </PartGate>
  );
}
