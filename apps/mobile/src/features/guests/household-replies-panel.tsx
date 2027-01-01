import { useHouseholdReplies } from "@ampm/api-client";
import { formatDay, type Household } from "@ampm/core";
import { Section, Text, useLayoutAt } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { PartGate } from "@/components/part-gate";

import { replyLines } from "./replies.format";

export interface HouseholdRepliesPanelProps {
  readonly household: Household;
}

/**
 * Each time a household answered, the last first (D-359): how, about how many of them, and
 * who wrote it down. Drawn, and asked for, only for whoever may read it.
 *
 *   {replyLog.canRead ? <HouseholdRepliesPanel household={household} /> : null}
 */
export function HouseholdRepliesPanel({ household }: HouseholdRepliesPanelProps) {
  const isPhone = !useLayoutAt("md");
  const replies = useHouseholdReplies(household.projectId, household.id);
  return (
    <PartGate title="Their replies" query={replies} testID="household-replies" isPlain>
      {({ items }) => (
        <Section title="Their replies" testID="household-replies">
          {items.length === 0 ? (
            <Text tone="muted">No reply is written down yet.</Text>
          ) : (
            <FactRows
              isStacked={isPhone}
              items={items.map((reply) => ({
                key: reply.id,
                label: formatDay(reply.submittedAt),
                ...replyLines(reply),
              }))}
            />
          )}
        </Section>
      )}
    </PartGate>
  );
}
