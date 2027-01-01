import { View } from "react-native";

import type { FoundGuest } from "@ampm/core";
import { DataTable, Text, type DataTableColumn } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { TablePanel } from "@/components/table-panel";

import { foundSummary, listWords } from "./guest-data.format";

const COLUMNS: DataTableColumn<FoundGuest>[] = [
  {
    key: "name",
    header: "Guest",
    width: 190,
    grow: true,
    render: ({ id, name, reach }) => (
      <View className="min-w-0" testID={`guest-data-row-${id}`}>
        <Text weight="semibold" tone="primary" numberOfLines={2} className="text-md">
          {name}
        </Text>
        {reach ? (
          <Text tone="muted" className="text-sm tabular-nums" numberOfLines={1}>
            {reach}
          </Text>
        ) : null}
      </View>
    ),
  },
  {
    key: "household",
    header: "Household",
    width: 140,
    grow: true,
    render: ({ household }) => (
      <Text numberOfLines={2} className="text-md">
        {household.name}
      </Text>
    ),
  },
  {
    key: "wedding",
    header: "Wedding",
    width: 140,
    grow: true,
    render: ({ wedding }) => (
      <Text numberOfLines={2} className="text-md">
        {wedding.name}
      </Text>
    ),
  },
  {
    key: "list",
    header: "Now",
    width: 150,
    render: (row) => <StatusMark label={listWords(row)} tone="neutral" />,
  },
];

export interface FoundGuestsTableProps {
  readonly rows: readonly FoundGuest[];
  readonly onOpen: (guest: FoundGuest) => void;
}

/**
 * Whoever a search found, on any wedding, after the history (AHistory): who, of which household, and whether they are on its list still. A row opens
 * what can be done with what AMPM holds of them.
 *
 *   <FoundGuestsTable rows={found.data.items} onOpen={open} />
 */
export function FoundGuestsTable({ rows, onOpen }: FoundGuestsTableProps) {
  return (
    <TablePanel testID="guest-data-table">
      <DataTable
        columns={COLUMNS}
        rows={rows}
        keyExtractor={({ id }) => id}
        onRowPress={onOpen}
        rowAccessibilityLabel={foundSummary}
      />
    </TablePanel>
  );
}
