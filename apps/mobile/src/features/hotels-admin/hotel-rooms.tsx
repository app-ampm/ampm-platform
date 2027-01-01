import { useRetireHotelRow } from "@ampm/api-client";
import type { RateItemView, RoomCategoryView } from "@ampm/core";
import { Button, DataTable, Section, Text, useLayoutAt, type DataTableColumn } from "@ampm/ui";

import { TablePanel } from "@/components/table-panel";

import { ClientPriceCell } from "./client-price-cell";
import { clientPriceFrom } from "./client-rates";
import { HotelPartCell, managedColumns } from "./hotel-row-cells";
import { RoomEditSheet } from "./room-edit-sheet";
import { RowActions } from "./row-actions";
import { countHeading, roomCountText, roomDetail } from "./subresources.format";
import {
  useHotelRecordPermissions,
  type HotelRowPermissions,
} from "./use-hotel-record-permissions";
import { useManagedRows, type ManagedRows } from "./use-managed-rows";

export interface HotelRoomsProps {
  readonly hotelId: string;
  readonly rooms: readonly RoomCategoryView[];
  /** The rate lines clients see, for the lowest price of each room; undefined while they load. */
  readonly clientItems: readonly RateItemView[] | undefined;
}

const ROOM: DataTableColumn<RoomCategoryView> = {
  key: "room",
  header: "Room",
  width: 128,
  grow: true,
  render: (room) => <HotelPartCell name={room.name} detail={roomDetail(room)} />,
};

const HOW_MANY: DataTableColumn<RoomCategoryView> = {
  key: "count",
  header: "How many",
  width: 104,
  render: (room) => <Text className="text-md">{roomCountText(room)}</Text>,
};

/** The columns, which fit the page's wide column from a tablet up; the room takes the spare width. */
function roomColumns(
  { clientItems }: HotelRoomsProps,
  rows: ManagedRows<RoomCategoryView>,
  can: HotelRowPermissions,
  isStacked: boolean,
): DataTableColumn<RoomCategoryView>[] {
  const price: DataTableColumn<RoomCategoryView> = {
    key: "price",
    header: "From, for clients",
    width: 136,
    align: isStacked ? "start" : "end",
    render: (room) => (
      <ClientPriceCell item={clientPriceFrom(clientItems ?? [], { roomCategoryId: room.id })} />
    ),
  };
  return managedColumns({
    lead: ROOM,
    rest: clientItems ? [HOW_MANY, price] : [HOW_MANY],
    actions:
      can.canUpdate || can.canDelete
        ? (room) => (
            <RowActions
              editLabel={`Edit ${room.name}`}
              deleteLabel={`Retire ${room.name}`}
              onEdit={can.canUpdate ? () => rows.edit(room) : undefined}
              onDelete={can.canDelete ? () => rows.remove(room) : undefined}
              testID={`room-${room.id}`}
            />
          )
        : null,
    isStacked,
  });
}

/**
 * The hotel's kinds of room: how many there are of each, what it is like, and the lowest price clients
 * see. A room is retired, not deleted (D-200), as a venue is.
 *
 *   <HotelRooms hotelId={id} rooms={hotel.rooms} clientItems={items} />
 */
export function HotelRooms(props: HotelRoomsProps) {
  const { hotelId, rooms } = props;
  const retire = useRetireHotelRow(hotelId);
  const can = useHotelRecordPermissions().places;
  const isStacked = !useLayoutAt("md");
  const rows = useManagedRows<RoomCategoryView>({
    noun: "room",
    testIdPrefix: "room",
    remove: {
      isPending: retire.isPending,
      mutate: (id, callbacks) => retire.mutate({ kind: "room", id }, callbacks),
    },
    copy: {
      verb: "Retire",
      done: "retired",
      description:
        "The room comes off the hotel’s page, and past records keep it. If a season’s rates still price it, change or close that season first.",
    },
    renderEditor: ({ open, item, onClose }) => (
      <RoomEditSheet hotelId={hotelId} open={open} room={item} onClose={onClose} />
    ),
  });
  return (
    <Section
      title={countHeading(rooms.length, "kind of room", "kinds of room")}
      trailing={
        can.canCreate ? (
          <Button variant="link" size="sm" onPress={rows.add} testID="room-section-add">
            Add a room
          </Button>
        ) : undefined
      }
      testID="room-section"
    >
      {rooms.length === 0 ? (
        <Text tone="muted">
          {can.canCreate ? "None yet. Add the kinds of room this hotel has." : "None yet."}
        </Text>
      ) : (
        <TablePanel>
          <DataTable
            columns={roomColumns(props, rows, can, isStacked)}
            rows={rooms}
            keyExtractor={(room) => room.id}
            testID="room-table"
          />
        </TablePanel>
      )}
      {rows.sheets}
    </Section>
  );
}
