import { View } from "react-native";

import { Avatar, Icon, Text } from "@ampm/ui";

import { PhoneRow } from "@/components/phone-row";
import { RowList } from "@/components/row-list";

import type { AuditEventsTableProps } from "./audit-events-table";
import { auditChanged, auditDeed, auditEventSummary, auditWho } from "./audit-log.format";
import { whenLabel } from "./when.format";

interface FaceProps {
  readonly name: string | undefined;
  readonly isMe: boolean;
}

/** A colleague's initials; a plain figure for a client, a guest and AMPM itself. */
function Face({ name, isMe }: FaceProps) {
  if (name) return <Avatar name={name} size="sm" tone={isMe ? "brand" : "highlight"} />;
  return (
    <View className="h-8 w-8 items-center justify-center rounded-full bg-surface-inset">
      <Icon name="user" size="sm" tone="muted" />
    </View>
  );
}

/**
 * What everyone did, on a phone in the team's new look: who, what they did and which details changed, with when at the
 * end of the row. A row opens the whole record.
 *
 *   <AuditPhoneList events={page.items} people={people} onOpen={setSelected} />
 */
export function AuditPhoneList({ events, people, onOpen }: AuditEventsTableProps) {
  const now = new Date();
  return (
    <RowList>
      {events.map((event, index) => {
        const who = auditWho(event, people);
        const name = event.actorUserId ? people.names.get(event.actorUserId) : undefined;
        return (
          <PhoneRow
            key={event.id}
            leading={<Face name={name} isMe={who === "You"} />}
            title={who}
            detail={auditDeed(event)}
            standing={auditChanged(event) ?? undefined}
            trailing={
              <Text tone="muted" className="max-w-24 text-right text-sm">
                {whenLabel(event.occurredAt, now)}
              </Text>
            }
            press={{ onPress: () => onOpen(event) }}
            label={auditEventSummary(event, people)}
            isFirst={index === 0}
            testID={`audit-row-${event.id}`}
          />
        );
      })}
    </RowList>
  );
}
