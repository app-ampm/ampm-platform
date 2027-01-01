import type { ReactNode } from "react";

import type { HotelStaffView } from "@ampm/core";
import { DataTable, Stack, Text, useLayoutAt, type DataTableColumn, type PageLink } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { TablePanel } from "@/components/table-panel";

import { hotelRowSummary, hotelStatusLabel } from "./hotels-admin.format";
import { hotelChecked, hotelUnderName, type RatesStanding } from "./hotels-list.format";

/** A hotel of the list with where it is, which the list itself names only by id. */
export interface HotelRow {
  readonly hotel: HotelStaffView;
  readonly place: string | null;
  readonly rates: RatesStanding;
}

function Name({ name, under }: { readonly name: string; readonly under?: string | undefined }) {
  return (
    <Stack>
      <Text weight="semibold" tone="primary" className="text-md">
        {name}
      </Text>
      {under ? (
        <Text tone="muted" className="text-sm">
          {under}
        </Text>
      ) : null}
    </Stack>
  );
}

const cell = (words: ReactNode) => <Text className="text-md">{words}</Text>;

/** Whether the website shows the hotel, and whether a demo does; its Photos page has the switch. */
function websiteWords({ publicShowcase, demoVisible }: HotelStaffView): string {
  if (publicShowcase) return demoVisible ? "Yes, and in demos" : "Yes";
  return demoVisible ? "In demos only" : "No";
}

// The Hotel column takes the spare width.
const COLUMNS: DataTableColumn<HotelRow>[] = [
  {
    key: "name",
    header: "Hotel",
    width: 220,
    grow: true,
    render: ({ hotel }) => <Name name={hotel.name} />,
  },
  {
    key: "place",
    header: "Place",
    width: 140,
    minWidth: 120,
    render: ({ place }) => cell(place ?? "—"),
  },
  {
    key: "rooms",
    header: "Rooms",
    width: 90,
    render: ({ hotel }) => cell(hotel.totalRooms ?? "—"),
  },
  {
    key: "lastVerified",
    header: "Last checked",
    width: 210,
    minWidth: 165,
    render: ({ hotel, rates }) => <StatusMark {...hotelChecked(hotel, rates, new Date())} />,
  },
  {
    key: "public",
    header: "On the website",
    width: 165,
    minWidth: 140,
    render: ({ hotel }) => cell(websiteWords(hotel)),
  },
  {
    key: "status",
    header: "Status",
    width: 120,
    render: ({ hotel }) => (
      <StatusMark
        label={hotelStatusLabel(hotel.status)}
        tone={hotel.status === "active" ? "success" : "neutral"}
      />
    ),
  },
];

/** A tablet has room for four columns: the place and the rooms stand under the hotel's name. */
const TABLET_COLUMNS: DataTableColumn<HotelRow>[] = COLUMNS.filter(
  ({ key }) => key !== "rooms" && key !== "place",
).map((column) =>
  column.key === "name"
    ? {
        ...column,
        width: 180,
        render: ({ hotel, place }) => (
          <Name name={hotel.name} under={hotelUnderName(hotel, place)} />
        ),
      }
    : column,
);

export interface HotelsTableProps {
  readonly rows: readonly HotelRow[];
  readonly linkTo: (hotel: HotelStaffView) => PageLink;
}

/**
 * The hotels (AHotelsTeam): the name, the place, the rooms, when it was last checked with old rates in gold, whether the
 * website shows it and its status. On a phone each is a block with the same facts under its name (AmHotelsTeam). A row
 * opens the hotel's page.
 *
 *   <HotelsTable rows={rows} linkTo={linkTo} />
 */
export function HotelsTable({ rows, linkTo }: HotelsTableProps) {
  const isTablet = useLayoutAt("md");
  const isDesktop = useLayoutAt("lg");
  return (
    <TablePanel testID="hotels-table">
      <DataTable
        columns={isTablet && !isDesktop ? TABLET_COLUMNS : COLUMNS}
        rows={rows}
        keyExtractor={({ hotel }) => hotel.id}
        rowLink={({ hotel }) => linkTo(hotel)}
        rowAccessibilityLabel={({ hotel }) => hotelRowSummary(hotel)}
      />
    </TablePanel>
  );
}
