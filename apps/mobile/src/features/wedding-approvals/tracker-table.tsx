import { View } from "react-native";

import type { StaffApproval } from "@ampm/core";
import { DataTable, Text, type DataTableColumn } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { TablePanel } from "@/components/table-panel";

import {
  isToChase,
  kindAndPrice,
  rowSummary,
  sentBy,
  waitingCell,
  waitingFor,
} from "./tracker.format";

interface CellProps {
  readonly approval: StaffApproval;
}

/** What it is, over its kind and, where it is an amount, how much. */
function WhatCell({ approval }: CellProps) {
  return (
    <View className="gap-0.5">
      <Text weight="semibold" tone="primary" numberOfLines={3} className="text-md">
        {approval.title}
      </Text>
      <Text tone="muted" numberOfLines={2} className="text-sm">
        {kindAndPrice(approval)}
      </Text>
    </View>
  );
}

/** How long it has waited, in gold once it is time to call them, over the day it is wanted by. */
function WaitingCell({ approval }: CellProps) {
  const now = new Date();
  return (
    <View className="gap-0.5">
      <StatusMark
        label={waitingCell(approval, now)}
        tone={isToChase(approval, now) ? "danger" : "info"}
      />
      <Text tone="muted" className="text-xs">
        {waitingFor(approval, now)}
      </Text>
    </View>
  );
}

// 530 in all, which fits beside the cards at 1280.
const COLUMNS: readonly DataTableColumn<StaffApproval>[] = [
  {
    key: "what",
    header: "What",
    width: 140,
    grow: true,
    render: (approval) => <WhatCell approval={approval} />,
  },
  {
    key: "version",
    header: "Version",
    width: 96,
    render: ({ versionNumber }) => <Text className="text-md">{`Version ${versionNumber}`}</Text>,
  },
  {
    key: "sent",
    header: "Sent by",
    width: 176,
    render: (approval) => <Text className="text-md">{sentBy(approval, new Date())}</Text>,
  },
  {
    key: "waiting",
    header: "Waiting",
    width: 124,
    render: (approval) => <WaitingCell approval={approval} />,
  },
];

export interface TrackerTableProps {
  readonly approvals: readonly StaffApproval[];
  readonly onOpen: (approval: StaffApproval) => void;
}

/**
 * What waits for the family as one table for every width (AApprTeam): what, which version, who asked them and when, and
 * how long it has waited. A row opens it.
 */
export function TrackerTable({ approvals, onOpen }: TrackerTableProps) {
  return (
    <TablePanel testID="approvals-table">
      <DataTable
        columns={COLUMNS}
        rows={approvals}
        keyExtractor={({ id }) => id}
        onRowPress={onOpen}
        rowAccessibilityLabel={(approval) => rowSummary(approval, new Date())}
      />
    </TablePanel>
  );
}
