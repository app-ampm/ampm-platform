import { View } from "react-native";

import type { AuditEventView } from "@ampm/core";
import { Button, Sheet, Stack, Text } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";

import { auditDeed, auditWho, formatMoment, type AuditPeople } from "./audit-log.format";

function jsonText(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

/** The record as it was kept, already masked when it was written, in an inset well. */
function SnapshotBlock({ label, value }: { readonly label: string; readonly value: unknown }) {
  const text = jsonText(value);
  if (!text) return null;
  return (
    <Stack gap={1.5}>
      <Text weight="bold">{label}</Text>
      <View className="rounded bg-surface-inset p-3.5">
        <Text variant="data" tone="body">
          {text}
        </Text>
      </View>
    </Stack>
  );
}

function eventFacts(event: AuditEventView, people: AuditPeople): readonly FactRow[] {
  return [
    { key: "when", label: "When", value: formatMoment(event.occurredAt) },
    {
      key: "who",
      label: "Who",
      value: auditWho(event, people),
      detail: event.actorUserId ?? undefined,
    },
    { key: "record", label: "Record", value: event.entityType, detail: event.entityId },
    { key: "from", label: "From", value: event.ipAddress },
    { key: "request", label: "Request", value: event.requestId },
  ];
}

export interface AuditEventDetailSheetProps {
  readonly event: AuditEventView | null;
  readonly people: AuditPeople;
  readonly onClose: () => void;
  /** Shows everything this person did; not offered for what AMPM did by itself. */
  readonly onPerson: (userId: string) => void;
}

/**
 * One line of the history in full: when, who, which record, the address it came from, and the record
 * before and after. A person's line leads to everything else they did, which is how to follow a client or
 * a colleague who has left: neither is in the team's list of names.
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
            {personId === people.me ? "See everything you did" : "See everything they did"}
          </Button>
        ) : undefined
      }
      testID="audit-event-detail"
    >
      {event ? (
        <Stack gap={4.5}>
          <FactRows items={eventFacts(event, people)} />
          <SnapshotBlock label="Before" value={event.before} />
          <SnapshotBlock label="After" value={event.after} />
        </Stack>
      ) : null}
    </Sheet>
  );
}
