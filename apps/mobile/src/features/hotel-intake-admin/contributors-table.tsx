import { View } from "react-native";

import type { HotelIntakeContributor } from "@ampm/core";
import { DataTable, Text, type DataTableColumn } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { TablePanel } from "@/components/table-panel";

import {
  contributorName,
  contributorState,
  contributorStateLabel,
  contributorStateTone,
  contributorSummary,
  requestName,
} from "./contributors.format";

function Standing({ contributor }: { readonly contributor: HotelIntakeContributor }) {
  const state = contributorState(contributor);
  return <StatusMark label={contributorStateLabel(state)} tone={contributorStateTone(state)} />;
}

const COLUMNS: DataTableColumn<HotelIntakeContributor>[] = [
  {
    key: "name",
    header: "Name",
    width: 140,
    grow: true,
    render: (row) => (
      <View className="min-w-0" testID={`contributor-row-${row.id}`}>
        <Text weight="semibold" tone="primary" numberOfLines={2} className="text-md">
          {contributorName(row)}
        </Text>
        {row.designation ? (
          <Text tone="muted" className="text-sm" numberOfLines={2}>
            {row.designation}
          </Text>
        ) : null}
      </View>
    ),
  },
  {
    key: "hotel",
    header: "Hotel",
    width: 145,
    grow: true,
    render: (row) => (
      <View className="min-w-0">
        <Text className="text-md" numberOfLines={2}>
          {row.hotelName}
        </Text>
        <Text tone="muted" className="text-sm" numberOfLines={1}>
          {requestName(row)}
        </Text>
      </View>
    ),
  },
  {
    key: "mobile",
    header: "Mobile",
    width: 160,
    render: ({ phone }) => <Text className="text-md tabular-nums">{phone || "—"}</Text>,
  },
  {
    key: "state",
    header: "Now",
    // The longest is "Asked to be removed", behind its mark.
    width: 195,
    render: (row) => <Standing contributor={row} />,
  },
];

export interface ContributorsTableProps {
  readonly rows: readonly HotelIntakeContributor[];
  readonly onOpen: (contributor: HotelIntakeContributor) => void;
}

/**
 * The people a search found, newest first, after the history (AHistory): who, for which hotel and form, their mobile
 * and whether they are still on it or asked to be removed. A row opens what AMPM keeps about them.
 *
 *   <ContributorsTable rows={found.data.items} onOpen={open} />
 */
export function ContributorsTable({ rows, onOpen }: ContributorsTableProps) {
  return (
    <TablePanel testID="contributors-table">
      <DataTable
        columns={COLUMNS}
        rows={rows}
        keyExtractor={(row) => row.id}
        onRowPress={onOpen}
        rowAccessibilityLabel={contributorSummary}
      />
    </TablePanel>
  );
}
