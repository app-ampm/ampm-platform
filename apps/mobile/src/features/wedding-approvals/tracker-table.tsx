import { View } from "react-native";

import type { StaffApproval } from "@ampm/core";
import { Card, DataTable, Row, StatusChip, Text, type DataTableColumn } from "@ampm/ui";

import { versionLine } from "@/features/approvals/approvals.format";
import { RecordPicture } from "@/features/approvals/record-picture";

import { answerChip, rowSummary, shortDay, waitingCell } from "./tracker.format";

interface CellProps {
  readonly approval: StaffApproval;
}

/** Its picture, what it is, and which version from whom. */
function WhatCell({ approval }: CellProps) {
  return (
    <Row gap={3.5}>
      <RecordPicture record={approval} className="h-11.5 w-14 shrink-0 rounded-lg" isSmall />
      <View className="min-w-0 flex-1">
        <Text weight="extrabold" numberOfLines={3}>
          {approval.title}
        </Text>
        <Text tone="muted" numberOfLines={2} className="text-md">
          {versionLine(approval)}
        </Text>
      </View>
    </Row>
  );
}

function WaitingCell({ approval }: CellProps) {
  const isWaiting = approval.status === "submitted";
  return (
    <Text tone={isWaiting ? undefined : "muted"} className="tabular-nums">
      {waitingCell(approval, new Date())}
    </Text>
  );
}

// 610 in all, which fits the card at 768 beside the folded menu.
const COLUMNS: DataTableColumn<StaffApproval>[] = [
  {
    key: "what",
    header: "What",
    width: 220,
    grow: true,
    render: (approval) => <WhatCell approval={approval} />,
  },
  {
    key: "waiting",
    header: "Waiting",
    width: 110,
    render: (approval) => <WaitingCell approval={approval} />,
  },
  {
    key: "by",
    header: "By",
    width: 100,
    render: ({ answerBy }) => (
      <Text className="tabular-nums">{shortDay(answerBy, new Date())}</Text>
    ),
  },
  {
    key: "answer",
    header: "Answer",
    width: 180,
    render: (approval) => <StatusChip {...answerChip(approval, new Date())} size="sm" wraps />,
  },
];

export interface TrackerTableProps {
  readonly approvals: readonly StaffApproval[];
  readonly onOpen: (approval: StaffApproval) => void;
}

/**
 * What the family was asked as a table on one paper card, from 768 (Admin-Approvals): what, how long it has
 * waited, by when, and what they said. A row opens it.
 */
export function TrackerTable({ approvals, onOpen }: TrackerTableProps) {
  return (
    <Card
      tone="paper"
      padding="none"
      className="px-4 pb-3 pt-4 md:rounded-3xl"
      testID="approvals-table"
    >
      <DataTable
        columns={COLUMNS}
        rows={approvals}
        keyExtractor={({ id }) => id}
        onRowPress={onOpen}
        rowAccessibilityLabel={(approval) => rowSummary(approval, new Date())}
      />
    </Card>
  );
}
