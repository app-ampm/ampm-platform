import { View } from "react-native";

import type { AuditEventView } from "@ampm/core";
import { Button, Section, Sheet, Stack, Text } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";

import { auditFacts } from "./audit-details.format";
import { auditDeed, personWords, type AuditPeople } from "./audit-log.format";

function jsonText(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

/** One side of the record as it was kept, already masked when it was written, in an inset well. */
function SnapshotBlock({ label, value }: { readonly label: string; readonly value: unknown }) {
  const text = jsonText(value);
  if (!text) return null;
  return (
    <Stack gap={1.5}>
      <Text weight="semibold" tone="primary" className="text-md">
        {label}
      </Text>
      <View className="rounded bg-surface-inset p-4">
        <Text variant="data" tone="body">
          {text}
        </Text>
      </View>
    </Stack>
  );
}

/** What finds the record again: its own number, whose, and the visit it was made on. */
const keptFacts = (event: AuditEventView): readonly FactRow[] => [
  { key: "record", label: "Record", value: event.entityType, detail: event.entityId },
  { key: "person", label: "Person", value: event.actorUserId },
  { key: "from", label: "From", value: event.ipAddress },
  { key: "request", label: "Request", value: event.requestId },
];

/** The event in words, then the record as it was kept. */
function WholeRecord({
  event,
  people,
}: {
  readonly event: AuditEventView;
  readonly people: AuditPeople;
}) {
  return (
    <Stack gap={8}>
      <FactRows items={auditFacts(event, people)} />
      <Section title="As it was kept">
        <Stack gap={4.5}>
          <FactRows items={keptFacts(event)} />
          <SnapshotBlock label="The record before" value={event.before} />
          <SnapshotBlock label="The record after" value={event.after} />
        </Stack>
      </Section>
    </Stack>
  );
}

export interface AuditEventDetailSheetProps {
  readonly event: AuditEventView | null;
  readonly people: AuditPeople;
  readonly onClose: () => void;
  /** Shows everything this person did; not offered for what AMPM did by itself. */
  readonly onPerson: (userId: string) => void;
}

/**
 * One line of the history in full (AmHistory): who, when and what it was before and after, then the record as it was
 * kept, with the address it came from. A person's line leads to everything else they did, which is how to follow a
 * client or a colleague who has left: neither is in the team's list of names.
 *
 *   <AuditEventDetailSheet event={selected} people={people} onClose={close} onPerson={narrowTo} />
 */
export function AuditEventDetailSheet({
  event,
  people,
  onClose,
  onPerson,
}: AuditEventDetailSheetProps) {
  const personId = event?.actorUserId ?? null;
  return (
    <Sheet
      open={event !== null}
      onClose={onClose}
      title={event ? auditDeed(event) : "History"}
      size="full"
      footer={
        personId ? (
          <Button
            variant="secondary"
            fullWidth
            onPress={() => onPerson(personId)}
            testID="audit-event-person"
          >
            {personWords(personId, people)}
          </Button>
        ) : undefined
      }
      testID="audit-event-detail"
    >
      {event ? <WholeRecord event={event} people={people} /> : null}
    </Sheet>
  );
}
