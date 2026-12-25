import { useRetireHotelRow } from "@ampm/api-client";
import type { RateItemView, VenueView } from "@ampm/core";
import { Button, DataTable, Text, type DataTableColumn } from "@ampm/ui";
import { View } from "react-native";

import { Panel } from "@/components/panel";

import { ClientPriceCell } from "./client-price-cell";
import { clientPriceFrom } from "./client-rates";
import { HotelNameCell } from "./hotel-name-cell";
import { RowActions } from "./row-actions";
import { countHeading, venueDetail, venueSize } from "./subresources.format";
import {
  useHotelRecordPermissions,
  type HotelRowPermissions,
} from "./use-hotel-record-permissions";
import { useManagedRows, type ManagedRows } from "./use-managed-rows";
import { useRoomForAllColumns } from "./use-room-for-all-columns";
import { VenueEditSheet } from "./venue-edit-sheet";

export interface HotelVenuesProps {
  readonly hotelId: string;
  /** Where the hotel is, which picks each venue's drawing. */
  readonly place: string;
  readonly venues: readonly VenueView[];
  /** The rate lines clients see, for the lowest price of each venue; undefined while they load. */
  readonly clientItems: readonly RateItemView[] | undefined;
}

const SIZE: DataTableColumn<VenueView> = {
  key: "size",
  header: "Also holds, and size",
  width: 156,
  render: (venue) => (
    <Text className="text-md" testID={`venue-${venue.id}-size`}>
      {venueSize(venue) || "Not given"}
    </Text>
  ),
};

/**
 * The venue takes the spare width. Where there is no room for the size's own column, the size follows
 * what the venue is, under its name.
 */
function venueColumns(
  { place, clientItems }: HotelVenuesProps,
  rows: ManagedRows<VenueView>,
  can: HotelRowPermissions,
  hasSizeColumn: boolean,
): DataTableColumn<VenueView>[] {
  return [
    {
      key: "venue",
      header: "Venue",
      width: 190,
      grow: true,
      render: (venue) => (
        <HotelNameCell
          hotelId={venue.id}
          name={venue.name}
          place={place}
          detail={
            hasSizeColumn
              ? venueDetail(venue)
              : [venueDetail(venue), venueSize(venue)].filter(Boolean).join(", ")
          }
        />
      ),
    },
    ...(hasSizeColumn ? [SIZE] : []),
    ...(clientItems
      ? [
          {
            key: "price",
            header: "From, for clients",
            width: 136,
            align: "end" as const,
            render: (venue: VenueView) => (
              <ClientPriceCell item={clientPriceFrom(clientItems, { venueId: venue.id })} />
            ),
          },
        ]
      : []),
    ...(can.canUpdate || can.canDelete
      ? [
          {
            key: "actions",
            header: "",
            width: 112,
            align: "end" as const,
            render: (venue: VenueView) => (
              <RowActions
                editLabel={`Edit ${venue.name}`}
                deleteLabel={`Retire ${venue.name}`}
                onEdit={can.canUpdate ? () => rows.edit(venue) : undefined}
                onDelete={can.canDelete ? () => rows.remove(venue) : undefined}
                testID={`venue-${venue.id}`}
              />
            ),
          },
        ]
      : []),
  ];
}

/**
 * The hotel's venues (Admin-Hotel's "Four venues"): what each is and seats, how else it is used, and the
 * lowest price clients see. A venue is retired, not deleted (D-200): past records keep it, and the server
 * refuses while a live rate card prices it.
 *
 *   <HotelVenues hotelId={id} place="Udaipur" venues={hotel.venues} clientItems={items} />
 */
export function HotelVenues(props: HotelVenuesProps) {
  const { hotelId, venues } = props;
  const retire = useRetireHotelRow(hotelId);
  const hasSizeColumn = useRoomForAllColumns();
  const can = useHotelRecordPermissions().places;
  const rows = useManagedRows<VenueView>({
    noun: "venue",
    testIdPrefix: "venue",
    remove: {
      isPending: retire.isPending,
      mutate: (id, callbacks) => retire.mutate({ kind: "venue", id }, callbacks),
    },
    copy: {
      verb: "Retire",
      done: "retired",
      description:
        "The venue comes off the hotel’s page, and past records keep it. If a live rate card still prices it, change or retire that card first.",
    },
    renderEditor: ({ open, item, onClose }) => (
      <VenueEditSheet hotelId={hotelId} open={open} venue={item} onClose={onClose} />
    ),
  });
  return (
    <Panel
      title={countHeading(venues.length, "venue", "venues")}
      trailing={
        can.canCreate ? (
          <Button
            variant="secondary"
            size="sm"
            icon="plus"
            onPress={rows.add}
            testID="venue-section-add"
          >
            Add a venue
          </Button>
        ) : undefined
      }
      testID="venue-section"
    >
      {venues.length === 0 ? (
        <Text tone="muted">
          {can.canCreate ? "None yet. Add the places where functions happen here." : "None yet."}
        </Text>
      ) : (
        <View className="-mx-3">
          <DataTable
            columns={venueColumns(props, rows, can, hasSizeColumn)}
            rows={venues}
            keyExtractor={(venue) => venue.id}
            testID="venue-table"
          />
        </View>
      )}
      {rows.sheets}
    </Panel>
  );
}
