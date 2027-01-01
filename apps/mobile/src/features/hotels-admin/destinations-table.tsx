import type { ReactNode } from "react";

import type { DestinationListItemView } from "@ampm/core";
import { Button, DataTable, Stack, Text, type DataTableColumn } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { TablePanel } from "@/components/table-panel";

import { DestinationWebsite } from "./destination-website";
import { destinationRegion, destinationRowSummary, hotelCountLabel } from "./destinations.format";
import { hotelStatusLabel } from "./hotels-admin.format";

type Column = DataTableColumn<DestinationListItemView>;

const cell = (words: ReactNode) => (
  <Text className="text-md" numberOfLines={3}>
    {words}
  </Text>
);

const FACTS: readonly Column[] = [
  {
    key: "name",
    header: "Place",
    width: 105,
    grow: true,
    render: ({ name, status }) => (
      <Stack>
        <Text weight="semibold" tone="primary" className="text-md">
          {name}
        </Text>
        {/* Only a place that is not in use says so. */}
        {status === "active" ? null : <StatusMark label={hotelStatusLabel(status)} />}
      </Stack>
    ),
  },
  {
    key: "region",
    header: "Region",
    width: 150,
    render: (place) => cell(destinationRegion(place)),
  },
  {
    key: "hotels",
    header: "Hotels",
    width: 105,
    render: ({ hotelCount }) => cell(hotelCountLabel(hotelCount)),
  },
  {
    key: "months",
    header: "Best months",
    width: 165,
    minWidth: 110,
    render: ({ bestSeason }) => cell(bestSeason?.trim() || "—"),
  },
];

/** The columns for a reader, and for a role that may change a place its switch and the way to its form. */
const columnsFor = (onOpen: DestinationsTableProps["onOpen"]): readonly Column[] => [
  ...FACTS,
  {
    key: "website",
    header: "On the website",
    width: 125,
    render: (place) => <DestinationWebsite destination={place} canUpdate={onOpen !== undefined} />,
  },
  ...(onOpen
    ? [
        {
          key: "edit",
          header: "",
          width: 60,
          holdsControl: () => true,
          render: (place: DestinationListItemView) => (
            <Button
              variant="link"
              onPress={() => onOpen(place)}
              accessibilityLabel={`Edit ${destinationRowSummary(place)}`}
              className="self-start"
              testID={`destination-${place.id}-open`}
            >
              Edit
            </Button>
          ),
        },
      ]
    : []),
];

export interface DestinationsTableProps {
  readonly destinations: readonly DestinationListItemView[];
  /** Opens a place's form; left out for a role that only reads. */
  readonly onOpen: ((destination: DestinationListItemView) => void) | undefined;
}

/**
 * The places a hotel can be filed under (APlacesTeam): where each is, its hotels, its best months, whether the website
 * lists it, and Edit for a role that may.
 *
 *   <DestinationsTable destinations={destinations} onOpen={edit} />
 */
export function DestinationsTable({ destinations, onOpen }: DestinationsTableProps) {
  return (
    <TablePanel testID="destinations-table">
      <DataTable columns={columnsFor(onOpen)} rows={destinations} keyExtractor={({ id }) => id} />
    </TablePanel>
  );
}
