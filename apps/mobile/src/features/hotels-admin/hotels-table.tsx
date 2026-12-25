import { use } from "react";

import { formatDay, type HotelStaffView } from "@ampm/core";
import {
  Card,
  DataTable,
  Icon,
  ListItem,
  Row,
  Stack,
  StatusChip,
  Text,
  useLayoutAt,
  type DataTableColumn,
  type PageLink,
} from "@ampm/ui";

import { TeamLookContext } from "@/navigation/team-look";

import { HotelNameCell, HotelThumb } from "./hotel-name-cell";
import { hotelRowSummary, hotelStatusLabel, hotelStatusTone } from "./hotels-admin.format";
import { checkedAgo, hotelUnderName } from "./hotels-list.format";
import { TableCard } from "./table-card";

/** A hotel of the list with where it is, which the list itself names only by id. */
export interface HotelRow {
  readonly hotel: HotelStaffView;
  readonly place: string | null;
}

/** Plain words in the team's new look, a chip before it. */
function StatusCell({ hotel }: { readonly hotel: HotelStaffView }) {
  const isPlain = use(TeamLookContext) !== null;
  if (isPlain) return <Text>{hotelStatusLabel(hotel.status)}</Text>;
  return (
    <StatusChip
      label={hotelStatusLabel(hotel.status)}
      tone={hotelStatusTone(hotel.status)}
      size="sm"
    />
  );
}

/** When anything about the hotel was last checked: how long ago, and the day. */
function CheckedCell({ hotel }: { readonly hotel: HotelStaffView }) {
  if (!hotel.lastVerifiedAt) return <Text tone="muted">Never</Text>;
  return (
    <Stack>
      <Text weight="semibold">{checkedAgo(hotel.lastVerifiedAt, new Date())}</Text>
      <Text tone="muted" className="text-sm tabular-nums">
        {formatDay(hotel.lastVerifiedAt)}
      </Text>
    </Stack>
  );
}

/** Whether the website shows the hotel, and whether a demo does; its Photos page has the switch. */
function WebsiteCell({ hotel }: { readonly hotel: HotelStaffView }) {
  return (
    <Stack>
      <Row gap={1.5}>
        {hotel.publicShowcase ? <Icon name="check" size="sm" /> : null}
        <Text weight={hotel.publicShowcase ? "bold" : "medium"}>
          {hotel.publicShowcase ? "Shown" : "Not shown"}
        </Text>
      </Row>
      {hotel.demoVisible ? (
        <Text tone="muted" className="text-sm">
          In demos too
        </Text>
      ) : null}
    </Stack>
  );
}

// From 1024 every column has its own; the Hotel column takes the spare width.
const COLUMNS: DataTableColumn<HotelRow>[] = [
  {
    key: "name",
    header: "Hotel",
    width: 205,
    grow: true,
    render: ({ hotel, place }) => (
      <HotelNameCell hotelId={hotel.id} name={hotel.name} place={place} />
    ),
  },
  {
    key: "rooms",
    header: "Rooms",
    width: 100,
    render: ({ hotel }) => <Text className="tabular-nums">{hotel.totalRooms ?? "—"}</Text>,
  },
  {
    key: "lastVerified",
    header: "Last checked",
    width: 165,
    render: ({ hotel }) => <CheckedCell hotel={hotel} />,
  },
  {
    key: "public",
    header: "On website",
    width: 150,
    render: ({ hotel }) => <WebsiteCell hotel={hotel} />,
  },
  {
    key: "status",
    header: "Status",
    width: 130,
    render: ({ hotel }) => <StatusCell hotel={hotel} />,
  },
];

const TABLET_WIDTH: Readonly<Record<string, number>> = {
  lastVerified: 120,
  public: 115,
  status: 105,
};

/** A tablet has room for four columns: the rooms join the place under the hotel's name, as on a phone. */
const TABLET_COLUMNS: DataTableColumn<HotelRow>[] = COLUMNS.filter(
  ({ key }) => key !== "rooms",
).map((column) =>
  column.key === "name"
    ? {
        ...column,
        render: ({ hotel, place }) => (
          <HotelNameCell
            hotelId={hotel.id}
            name={hotel.name}
            place={place}
            detail={hotelUnderName(hotel, place)}
          />
        ),
      }
    : { ...column, width: TABLET_WIDTH[column.key] ?? column.width },
);

export interface HotelsTableProps {
  readonly rows: readonly HotelRow[];
  readonly linkTo: (hotel: HotelStaffView) => PageLink;
}

/** The hotels on a phone: the picture, the name, where it is with its rooms, and the status. */
function HotelRows({ rows, linkTo }: HotelsTableProps) {
  return (
    <Card tone="paper" padding="none" className="px-4.5 py-2" testID="hotels-table">
      {rows.map(({ hotel, place }, index) => (
        <ListItem
          key={hotel.id}
          tone="plain"
          leading={<HotelThumb hotelId={hotel.id} place={place} />}
          title={hotel.name}
          subtitle={hotelUnderName(hotel, place)}
          meta={
            hotel.lastVerifiedAt
              ? `Checked ${checkedAgo(hotel.lastVerifiedAt, new Date()).toLowerCase()}`
              : "Never checked"
          }
          trailing={hotel.status === "active" ? undefined : <StatusCell hotel={hotel} />}
          {...linkTo(hotel)}
          accessibilityLabel={hotelRowSummary(hotel)}
          className={index === 0 ? "border-t-0" : undefined}
          testID={`hotel-row-${hotel.id}`}
        />
      ))}
    </Card>
  );
}

/**
 * The hotels as a table on one paper card from 768 (Admin-Hotels), or rows on a phone: the hotel with its
 * place, its rooms, when it was last checked, whether the website shows it and its status. A row opens the
 * hotel's page.
 *
 *   <HotelsTable rows={rows} linkTo={linkTo} />
 */
export function HotelsTable({ rows, linkTo }: HotelsTableProps) {
  const isTable = useLayoutAt("md");
  const isDesktop = useLayoutAt("lg");
  if (!isTable) return <HotelRows rows={rows} linkTo={linkTo} />;
  return (
    <TableCard testID="hotels-table">
      <DataTable
        columns={isDesktop ? COLUMNS : TABLET_COLUMNS}
        rows={rows}
        keyExtractor={({ hotel }) => hotel.id}
        rowLink={({ hotel }) => linkTo(hotel)}
        rowAccessibilityLabel={({ hotel }) => hotelRowSummary(hotel)}
      />
    </TableCard>
  );
}
