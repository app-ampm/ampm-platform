import type { HotelRoomClientView } from "@ampm/core";
import { Stack, Text } from "@ampm/ui";

import { roomKindLine } from "./hotel-detail.format";
import { facilitiesLine, roomMetaLine } from "./hotels.format";

function RoomRow({ room }: { readonly room: HotelRoomClientView }) {
  const lines = [roomKindLine(room), room.description, facilitiesLine(room.facilities)].filter(
    (line): line is string => Boolean(line),
  );
  const size = roomMetaLine(room);
  return (
    <Stack gap={1} className="border-t border-subtle py-3.5" testID={`hotel-room-${room.id}`}>
      <Text weight="extrabold" className="lg:text-lg">
        {room.name}
      </Text>
      {size ? <Text weight="semibold">{size}</Text> : null}
      {lines.map((line) => (
        <Text key={line} tone="muted" className="text-md">
          {line}
        </Text>
      ))}
    </Stack>
  );
}

/** The room categories a client weighs (CP-05): how many, how many they sleep, their size and what is in them. */
export function HotelRooms({ rooms }: { readonly rooms: readonly HotelRoomClientView[] }) {
  return (
    <Stack gap={0} testID="hotel-rooms">
      {rooms.map((room) => (
        <RoomRow key={room.id} room={room} />
      ))}
    </Stack>
  );
}
