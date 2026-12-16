import type { HotelIntakeContributor } from "@ampm/core";
import { Card, DataTable, Stack, StatusChip, Text, type DataTableColumn } from "@ampm/ui";

import {
  contributorName,
  contributorState,
  contributorStateLabel,
  contributorStateTone,
  contributorSummary,
} from "./contributors.format";

const COLUMNS: DataTableColumn<HotelIntakeContributor>[] = [
  {
    key: "name",
    header: "Contributor",
    width: 200,
    grow: true,
    render: (row) => (
      <Stack gap={0}>
        <Text variant="bodySmall" tone="primary" numberOfLines={1}>
          {contributorName(row)}
        </Text>
        {row.designation ? (
          <Text variant="bodySmall" tone="muted" numberOfLines={1}>
            {row.designation}
          </Text>
        ) : null}
      </Stack>
    ),
  },
  {
    key: "hotel",
    header: "Hotel and request",
    width: 220,
    grow: true,
    render: (row) => (
      <Stack gap={0}>
        <Text variant="bodySmall" numberOfLines={1}>
          {row.hotelName}
        </Text>
        <Text variant="data" tone="muted">
          {row.isTest ? `${row.reference} · TEST` : row.reference}
        </Text>
      </Stack>
    ),
  },
  {
    key: "mobile",
    header: "Mobile",
    width: 150,
    render: (row) => <Text variant="data">{row.phone || "—"}</Text>,
  },
  {
    key: "state",
    header: "State",
    width: 140,
    render: (row) => {
      const state = contributorState(row);
      return (
        <StatusChip
          label={contributorStateLabel(state)}
          tone={contributorStateTone(state)}
          size="sm"
        />
      );
    },
  },
];

export interface ContributorsTableProps {
  readonly rows: readonly HotelIntakeContributor[];
  readonly onOpen: (contributor: HotelIntakeContributor) => void;
}

/**
 * The contributors a search found, newest first: who, for which hotel and request, their mobile and
 * whether they are still on the request. Tap a row for the contributor's record and its actions.
 *
 *   <ContributorsTable rows={found.data.items} onOpen={open} />
 */
export function ContributorsTable({ rows, onOpen }: ContributorsTableProps) {
  return (
    <Card padding="sm" testID="contributors-table">
      <DataTable
        columns={COLUMNS}
        rows={rows}
        keyExtractor={(row) => row.id}
        onRowPress={onOpen}
        rowAccessibilityLabel={contributorSummary}
      />
    </Card>
  );
}
