import type { AuditEventView } from "@ampm/core";
import { Button, Stack } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";

import { auditFacts } from "./audit-details.format";
import { auditDeed, personWords, type AuditPeople } from "./audit-log.format";

export interface AuditEventPanelProps {
  readonly event: AuditEventView;
  readonly people: AuditPeople;
  /** The record as it was kept, on the sheet. */
  readonly onWhole: () => void;
  /** Shows everything this person did; not offered for what AMPM did by itself. */
  readonly onPerson: (userId: string) => void;
}

/**
 * One event beside the history (AHistory): what was done, by whom and when, and what it was before and after. The whole
 * record and the rest of what that person did are one press away.
 *
 *   <AuditEventPanel event={event} people={people} onWhole={openSheet} onPerson={narrowTo} />
 */
export function AuditEventPanel({ event, people, onWhole, onPerson }: AuditEventPanelProps) {
  const { actorUserId } = event;
  return (
    <Panel title={auditDeed(event)} testID="audit-event-panel">
      <FactRows items={auditFacts(event, people)} isNarrow />
      <Stack align="start">
        <Button variant="link" onPress={onWhole} testID="audit-event-whole">
          See the whole record
        </Button>
        {actorUserId ? (
          <Button
            variant="link"
            onPress={() => onPerson(actorUserId)}
            testID="audit-event-panel-person"
          >
            {personWords(actorUserId, people)}
          </Button>
        ) : null}
      </Stack>
    </Panel>
  );
}
