import { View } from "react-native";

import type { AuditEventView } from "@ampm/core";
import { DataTable, Text, type DataTableColumn } from "@ampm/ui";

import { TablePanel } from "@/components/table-panel";

import {
  auditChanged,
  auditDeed,
  auditEventSummary,
  auditWho,
  type AuditPeople,
} from "./audit-log.format";
import { whenLabel } from "./when.format";

interface CellProps {
  readonly children: string;
  readonly lines?: number | undefined;
}

function Cell({ children, lines = 2 }: CellProps) {
  return (
    <Text numberOfLines={lines} className="text-md">
      {children}
    </Text>
  );
}

// The widths leave room for the open event beside the table at 1280.
const columnsFor = (people: AuditPeople, now: Date): DataTableColumn<AuditEventView>[] => [
  {
    key: "when",
    header: "When",
    width: 155,
    render: (event) => (
      <View testID={`audit-row-${event.id}`}>
        <Text weight="semibold" tone="primary" className="text-md tabular-nums">
          {whenLabel(event.occurredAt, now)}
        </Text>
      </View>
    ),
  },
  {
    key: "who",
    header: "Who",
    width: 130,
    render: (event) => <Cell>{auditWho(event, people)}</Cell>,
  },
  {
    key: "what",
    header: "What they did",
    width: 130,
    grow: true,
    render: (event) => <Cell lines={3}>{auditDeed(event)}</Cell>,
  },
  {
    key: "detail",
    header: "What changed",
    width: 136,
    render: (event) => <Cell lines={3}>{auditChanged(event) ?? "—"}</Cell>,
  },
];

export interface AuditEventsTableProps {
  /** What happened, newest first. */
  readonly events: readonly AuditEventView[];
  readonly people: AuditPeople;
  readonly onOpen: (event: AuditEventView) => void;
  /** The event open beside the table. */
  readonly openId: string | undefined;
}

/**
 * What everyone did, newest first (AHistory, AmHistory): when, who, what they did and which details changed. A row opens
 * the event.
 *
 *   <AuditEventsTable events={page.items} people={people} onOpen={pick} openId={beside?.id} />
 */
export function AuditEventsTable({ events, people, onOpen, openId }: AuditEventsTableProps) {
  return (
    <TablePanel testID="audit-table">
      <DataTable
        columns={columnsFor(people, new Date())}
        rows={events}
        keyExtractor={(event) => event.id}
        onRowPress={onOpen}
        rowAccessibilityLabel={(event) => auditEventSummary(event, people)}
        selectedKey={openId}
      />
    </TablePanel>
  );
}
