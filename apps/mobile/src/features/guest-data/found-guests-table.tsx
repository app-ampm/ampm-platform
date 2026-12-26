import { View } from "react-native";

import type { FoundGuest } from "@ampm/core";
import { DataTable, Icon, Text, useLayoutAt, type DataTableColumn } from "@ampm/ui";

import { PhoneRow } from "@/components/phone-row";
import { RowList } from "@/components/row-list";
import { StatusMark } from "@/components/status-mark";
import { TableCard } from "@/features/admin/table-card";

import { foundSummary, listWords } from "./guest-data.format";

const COLUMNS: DataTableColumn<FoundGuest>[] = [
  {
    key: "name",
    header: "Guest",
    width: 190,
    grow: true,
    render: ({ name, reach }) => (
      <View className="min-w-0">
        <Text weight="extrabold" numberOfLines={2}>
          {name}
        </Text>
        {reach ? (
          <Text tone="muted" className="text-md tabular-nums" numberOfLines={1}>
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
    render: ({ household }) => <Text numberOfLines={2}>{household.name}</Text>,
  },
  {
    key: "wedding",
    header: "Wedding",
    width: 140,
    grow: true,
    render: ({ wedding }) => <Text numberOfLines={2}>{wedding.name}</Text>,
  },
  {
    key: "list",
    header: "Now",
    width: 130,
    render: (row) => <StatusMark label={listWords(row)} tone="neutral" />,
  },
];

export interface FoundGuestsTableProps {
  readonly rows: readonly FoundGuest[];
  readonly onOpen: (guest: FoundGuest) => void;
}

/**
 * Whoever a search found, on any wedding: who, of which household, and whether they are on its list still. A row opens
 * what can be done with what AMPM holds of them.
 *
 *   <FoundGuestsTable rows={found.data.items} onOpen={open} />
 */
export function FoundGuestsTable({ rows, onOpen }: FoundGuestsTableProps) {
  if (useLayoutAt("md")) {
    return (
      <TableCard testID="guest-data-table">
        <DataTable
          columns={COLUMNS}
          rows={rows}
          keyExtractor={({ id }) => id}
          onRowPress={onOpen}
          rowAccessibilityLabel={foundSummary}
        />
      </TableCard>
    );
  }
  return (
    <RowList>
      {rows.map((row, index) => (
        <PhoneRow
          key={row.id}
          title={row.name}
          detail={`${row.household.name}, ${row.wedding.name}`}
          standing={listWords(row)}
          trailing={<Icon name="chevron-right" size="sm" tone="muted" />}
          press={{ onPress: () => onOpen(row) }}
          label={foundSummary(row)}
          isFirst={index === 0}
          testID={`guest-data-row-${row.id}`}
        />
      ))}
    </RowList>
  );
}
