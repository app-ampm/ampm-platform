import { use } from "react";

import type { AuditEventView } from "@ampm/core";
import { Avatar, DataTable, Row, Text, useLayoutAt, type DataTableColumn } from "@ampm/ui";

import { TeamLookContext } from "@/navigation/team-look";

import {
  auditChanged,
  auditDeed,
  auditEventSummary,
  auditWho,
  type AuditPeople,
} from "./audit-log.format";
import { AuditPhoneList } from "./audit-phone-list";
import { TableCard } from "./table-card";
import { whenLabel } from "./when.format";

function WhoCell({
  event,
  people,
}: {
  readonly event: AuditEventView;
  readonly people: AuditPeople;
}) {
  const who = auditWho(event, people);
  const name = event.actorUserId ? people.names.get(event.actorUserId) : undefined;
  return (
    <Row gap={2.5}>
      {name ? <Avatar name={name} size="sm" tone={who === "You" ? "brand" : "highlight"} /> : null}
      <Text weight="bold" numberOfLines={2} className="min-w-0 shrink">
        {who}
      </Text>
    </Row>
  );
}

interface ColumnOptions {
  readonly people: AuditPeople;
  readonly now: Date;
  readonly isDesktop: boolean;
}

// The widths add up to 600, inside the card at 768 beside the folded menu; a desk has room for more of
// what changed.
function columnsFor({ people, now, isDesktop }: ColumnOptions): DataTableColumn<AuditEventView>[] {
  return [
    {
      key: "when",
      header: "When",
      width: isDesktop ? 160 : 130,
      render: (event) => (
        <Text tone="muted" weight="bold" className="text-md">
          {whenLabel(event.occurredAt, now)}
        </Text>
      ),
    },
    {
      key: "who",
      header: "Who",
      width: isDesktop ? 200 : 160,
      render: (event) => <WhoCell event={event} people={people} />,
    },
    {
      key: "what",
      header: "What they did",
      width: isDesktop ? 200 : 170,
      grow: true,
      render: (event) => <Text numberOfLines={2}>{auditDeed(event)}</Text>,
    },
    {
      key: "detail",
      header: "What changed",
      width: isDesktop ? 240 : 140,
      render: (event) => (
        <Text numberOfLines={3} className="text-md">
          {auditChanged(event) ?? "—"}
        </Text>
      ),
    },
  ];
}

export interface AuditEventsTableProps {
  /** What happened, newest first. */
  readonly events: readonly AuditEventView[];
  readonly people: AuditPeople;
  readonly onOpen: (event: AuditEventView) => void;
}

/**
 * What everyone did, newest first (Admin-History): when, who, what they did and which details changed. A
 * row opens the whole record.
 *
 *   <AuditEventsTable events={page.items} people={people} onOpen={setSelected} />
 */
export function AuditEventsTable({ events, people, onOpen }: AuditEventsTableProps) {
  const isNewLook = use(TeamLookContext) !== null;
  const isWide = useLayoutAt("md");
  const isDesktop = useLayoutAt("lg");
  if (isNewLook && !isWide)
    return <AuditPhoneList events={events} people={people} onOpen={onOpen} />;
  return (
    <TableCard testID="audit-table">
      <DataTable
        columns={columnsFor({ people, now: new Date(), isDesktop })}
        rows={events}
        keyExtractor={(event) => event.id}
        onRowPress={onOpen}
        rowAccessibilityLabel={(event) => auditEventSummary(event, people)}
      />
    </TableCard>
  );
}
