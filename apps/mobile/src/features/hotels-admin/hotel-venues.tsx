import { useRetireHotelRow } from "@ampm/api-client";
import type { RateItemView, VenueView } from "@ampm/core";
import { Button, DataTable, Section, Text, useLayoutAt, type DataTableColumn } from "@ampm/ui";

import { TablePanel } from "@/components/table-panel";

import { ClientPriceCell } from "./client-price-cell";
import { clientPriceFrom } from "./client-rates";
import { HotelPartCell, managedColumns } from "./hotel-row-cells";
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
  readonly venues: readonly VenueView[];
  /** The rate lines clients see, for the lowest price of each venue; undefined while they load. */
  readonly clientItems: readonly RateItemView[] | undefined;
}

const SIZE: DataTableColumn<VenueView> = {
  key: "size",
  header: "Holds, and size",
  width: 180,
  minWidth: 140,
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
const venueLead = (hasSizeColumn: boolean): DataTableColumn<VenueView> => ({
  key: "venue",
  header: "Venue",
  width: 160,
  grow: true,
  render: (venue) => (
    <HotelPartCell
      name={venue.name}
      detail={
        hasSizeColumn
          ? venueDetail(venue)
          : [venueDetail(venue), venueSize(venue)].filter(Boolean).join(", ")
      }
    />
  ),
});

function venueColumns(
  { clientItems }: HotelVenuesProps,
  rows: ManagedRows<VenueView>,
  can: HotelRowPermissions,
  { hasSizeColumn, isStacked }: { readonly hasSizeColumn: boolean; readonly isStacked: boolean },
): DataTableColumn<VenueView>[] {
  const price: DataTableColumn<VenueView> = {
    key: "price",
    header: "From, for clients",
    width: 144,
    minWidth: 128,
    align: isStacked ? "start" : "end",
    render: (venue) => (
      <ClientPriceCell item={clientPriceFrom(clientItems ?? [], { venueId: venue.id })} />
    ),
  };
  return managedColumns({
    lead: venueLead(hasSizeColumn),
    rest: [...(hasSizeColumn ? [SIZE] : []), ...(clientItems ? [price] : [])],
    actions:
      can.canUpdate || can.canDelete
        ? (venue) => (
            <RowActions
              editLabel={`Edit ${venue.name}`}
              deleteLabel={`Retire ${venue.name}`}
              onEdit={can.canUpdate ? () => rows.edit(venue) : undefined}
              onDelete={can.canDelete ? () => rows.remove(venue) : undefined}
              testID={`venue-${venue.id}`}
            />
          )
        : null,
    isStacked,
  });
}

/**
 * The hotel's venues (Admin-Hotel's "Four venues"): what each is and seats, how else it is used, and the
 * lowest price clients see. A venue is retired, not deleted (D-200): past records keep it, and the server
 * refuses while a season’s rates price it.
 *
 *   <HotelVenues hotelId={id} venues={hotel.venues} clientItems={items} />
 */
export function HotelVenues(props: HotelVenuesProps) {
  const { hotelId, venues } = props;
  const retire = useRetireHotelRow(hotelId);
  const hasSizeColumn = useRoomForAllColumns();
  const isStacked = !useLayoutAt("md");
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
        "The venue comes off the hotel’s page, and past records keep it. If a season’s rates still price it, change or close that season first.",
    },
    renderEditor: ({ open, item, onClose }) => (
      <VenueEditSheet hotelId={hotelId} open={open} venue={item} onClose={onClose} />
    ),
  });
  return (
    <Section
      title={countHeading(venues.length, "venue", "venues")}
      trailing={
        can.canCreate ? (
          <Button variant="link" size="sm" onPress={rows.add} testID="venue-section-add">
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
        <TablePanel>
          <DataTable
            columns={venueColumns(props, rows, can, { hasSizeColumn, isStacked })}
            rows={venues}
            keyExtractor={(venue) => venue.id}
            testID="venue-table"
          />
        </TablePanel>
      )}
      {rows.sheets}
    </Section>
  );
}
