import { View } from "react-native";

import { useRetireHotelRow } from "@ampm/api-client";
import type { RateItemView, RoomCategoryView } from "@ampm/core";
import { Button, DataTable, Text, type DataTableColumn } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { ClientPriceCell } from "./client-price-cell";
import { clientPriceFrom } from "./client-rates";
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

function RoomCell({ room }: { readonly room: RoomCategoryView }) {
  const detail = roomDetail(room);
  return (
    <>
      <Text weight="extrabold" className="text-lg">
        {room.name}
      </Text>
      {detail ? (
        <Text tone="muted" className="text-md">
          {detail}
        </Text>
      ) : null}
    </>
  );
}

/** The columns, which fit the card from a tablet up; the room takes the spare width. */
function roomColumns(
  { clientItems }: HotelRoomsProps,
  rows: ManagedRows<RoomCategoryView>,
  can: HotelRowPermissions,
): DataTableColumn<RoomCategoryView>[] {
  return [
    {
      key: "room",
      header: "Room",
      width: 160,
      grow: true,
      render: (room) => <RoomCell room={room} />,
    },
    {
      key: "count",
      header: "How many",
      width: 110,
      render: (room) => <Text>{roomCountText(room)}</Text>,
    },
    ...(clientItems
      ? [
          {
            key: "price",
            header: "From, for clients",
            width: 150,
            align: "end" as const,
            render: (room: RoomCategoryView) => (
              <ClientPriceCell item={clientPriceFrom(clientItems, { roomCategoryId: room.id })} />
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
            render: (room: RoomCategoryView) => (
              <RowActions
                editLabel={`Edit ${room.name}`}
                deleteLabel={`Retire ${room.name}`}
                onEdit={can.canUpdate ? () => rows.edit(room) : undefined}
                onDelete={can.canDelete ? () => rows.remove(room) : undefined}
                testID={`room-${room.id}`}
              />
            ),
          },
        ]
      : []),
  ];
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
        "The room comes off the hotel’s page, and past records keep it. If a live rate card still prices it, change or retire that card first.",
    },
    renderEditor: ({ open, item, onClose }) => (
      <RoomEditSheet hotelId={hotelId} open={open} room={item} onClose={onClose} />
    ),
  });
  return (
    <Panel
      title={countHeading(rooms.length, "kind of room", "kinds of room")}
      trailing={
        can.canCreate ? (
          <Button
            variant="secondary"
            size="sm"
            icon="plus"
            onPress={rows.add}
            testID="room-section-add"
          >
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
        <View className="-mx-3">
          <DataTable
            columns={roomColumns(props, rows, can)}
            rows={rooms}
            keyExtractor={(room) => room.id}
            testID="room-table"
          />
        </View>
      )}
      {rows.sheets}
    </Panel>
  );
}
