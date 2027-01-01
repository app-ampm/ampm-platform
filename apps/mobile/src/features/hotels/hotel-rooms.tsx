import { View } from "react-native";

import type { HotelDetailView, HotelRoomClientView } from "@ampm/core";
import { DataTable, Section, Text, useLayoutAt, type DataTableColumn } from "@ampm/ui";

import {
  roomCountText,
  roomFactsLine,
  roomMoreLines,
  roomSize,
  roomsPerSquare,
  roomsTitle,
  sleepsText,
  squareText,
} from "./hotel-rooms.format";

/** Twelve to a line, so that a line is quick to count. */
const IN_A_LINE = 12;

/** The rooms of one category as squares: which kind there are most of shows before any number is read. */
function RoomSquares({ count, perSquare }: { readonly count: number; readonly perSquare: number }) {
  const squares = Math.ceil(count / perSquare);
  const lines = Math.ceil(squares / IN_A_LINE);
  return (
    <View className="gap-1" aria-hidden testID="room-squares">
      {Array.from({ length: lines }, (_, line) => (
        <View key={line} className="flex-row gap-1">
          {Array.from({ length: Math.min(IN_A_LINE, squares - line * IN_A_LINE) }, (__, index) => (
            <View key={index} className="h-2.5 w-2.5 border border-accent bg-highlight" />
          ))}
        </View>
      ))}
    </View>
  );
}

function MoreLines({ room }: { readonly room: HotelRoomClientView }) {
  return roomMoreLines(room).map((line) => (
    <Text key={line} variant="bodySmall" tone="muted" className="lg:text-sm">
      {line}
    </Text>
  ));
}

const words = (text: string | null) => <Text className="text-md">{text ?? "Not given"}</Text>;

type RoomColumn = DataTableColumn<HotelRoomClientView>;

const NAME: RoomColumn = {
  key: "name",
  header: "Room",
  width: 180,
  grow: true,
  render: (room) => (
    <View className="gap-1">
      <Text variant="heading" aria-level={3} className="text-2xl xl:text-3xl">
        {room.name}
      </Text>
      <MoreLines room={room} />
    </View>
  ),
};

const countColumn = (perSquare: number): RoomColumn => ({
  key: "count",
  header: "How many",
  width: 256,
  render: ({ roomCount }) =>
    roomCount === null ? (
      words(null)
    ) : (
      <View className="flex-row items-center gap-4.5">
        <Text weight="semibold" className="min-w-8 text-md tabular-nums" tone="primary">
          {roomCount}
        </Text>
        <RoomSquares count={roomCount} perSquare={perSquare} />
      </View>
    ),
});

/** What a category may say, a column each; a column nobody fills is left out. */
const FACTS: readonly {
  readonly header: string;
  readonly width: number;
  readonly of: (room: HotelRoomClientView) => string | null;
}[] = [
  { header: "Sleeps", width: 160, of: sleepsText },
  { header: "Size", width: 120, of: roomSize },
  { header: "Beds", width: 130, of: (room) => room.bedConfiguration },
  { header: "View", width: 120, of: (room) => room.viewLabel },
];

function roomColumns(rooms: readonly HotelRoomClientView[]): RoomColumn[] {
  const facts = FACTS.filter(({ of }) => rooms.some((room) => of(room) !== null));
  return [
    NAME,
    countColumn(roomsPerSquare(rooms)),
    ...facts.map(({ header, width, of }) => ({
      key: header,
      header,
      width,
      render: (room: HotelRoomClientView) => words(of(room)),
    })),
  ];
}

/** A category on a phone: its name against how many there are, and the rest in a line. */
function RoomRow({ room }: { readonly room: HotelRoomClientView }) {
  const count = roomCountText(room);
  const facts = roomFactsLine(room);
  return (
    <View className="gap-1.5 border-t border-subtle py-4.5" testID={`hotel-room-${room.id}`}>
      <View className="flex-row items-baseline justify-between gap-3.5">
        <Text variant="heading" aria-level={3} className="shrink">
          {room.name}
        </Text>
        {count ? <Text variant="label">{count}</Text> : null}
      </View>
      {facts ? <Text variant="bodySmall">{facts}</Text> : null}
      <MoreLines room={room} />
    </View>
  );
}

/** The room categories a client weighs (CP-05): how many, how many they sleep, their size and what is in them. */
export function HotelRooms({ hotel }: { readonly hotel: HotelDetailView }) {
  const { rooms } = hotel;
  const isDesk = useLayoutAt("lg");
  const hasCounts = rooms.some(({ roomCount }) => roomCount !== null);
  return (
    <Section
      title={roomsTitle(hotel)}
      size="lg"
      trailing={isDesk && hasCounts ? <Text>{squareText(roomsPerSquare(rooms))}</Text> : undefined}
      testID="hotel-rooms"
    >
      {isDesk ? (
        // The cells keep their own room at the sides, so the first column's words line up with the title.
        <View className="-mx-3.5">
          <DataTable
            columns={roomColumns(rooms)}
            rows={rooms}
            keyExtractor={(room) => room.id}
            testID="hotel-room-table"
          />
        </View>
      ) : (
        <View className="border-b border-subtle">
          {rooms.map((room) => (
            <RoomRow key={room.id} room={room} />
          ))}
        </View>
      )}
    </Section>
  );
}
