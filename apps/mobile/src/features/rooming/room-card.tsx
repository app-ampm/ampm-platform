import type { RoomOnBoard } from "@ampm/core";
import { Card, cn, Icon, Row, Text } from "@ampm/ui";

import { bedsWords, isGivenOut, roomFault, roomLine, roomSummary } from "./rooming.format";
import { useDropPlace } from "./use-drag";

export interface RoomCardProps {
  readonly room: RoomOnBoard;
  readonly onPress: () => void;
  /** Puts the home that was dragged here in the room; left out for whoever may not. */
  readonly onDropHome?: (() => void) | undefined;
}

/** Whether it needs a look, or the hotel has it as it is. */
function Mark({ room }: { readonly room: RoomOnBoard }) {
  if (roomFault(room)) return <Icon name="alert-circle" size="xs" tone="accent" />;
  if (room.status !== "confirmed") return null;
  return <Icon name="check" size="xs" tone="accent" />;
}

/** The number, then how many of its beds are taken and what the team has to know about it. */
function Head({ room }: { readonly room: RoomOnBoard }) {
  const beds = isGivenOut(room) ? bedsWords(room) : null;
  return (
    <Row gap={1.5} align="center">
      <Text weight="bold" tone="primary" numberOfLines={1} className="min-w-0 flex-1 text-sm">
        {room.number ?? "No number"}
      </Text>
      {beds ? (
        <Text tone="primary" className="text-xs tabular-nums">
          {beds}
        </Text>
      ) : null}
      <Mark room={room} />
    </Row>
  );
}

/**
 * One room of the board (ARooming): brown with who has it, or only a dashed gold line while it is empty, so the rooms
 * still to fill stand out. A home that is dragged over it shows a full line.
 *
 *   <RoomCard room={room} onPress={() => open(room.id)} onDropHome={putHere} />
 */
export function RoomCard({ room, onPress, onDropHome }: RoomCardProps) {
  const isEmpty = !isGivenOut(room);
  const { ref, isOver } = useDropPlace(room.keptFor === null ? onDropHome : undefined);
  return (
    <Card
      ref={ref}
      tone="flat"
      padding="none"
      onPress={onPress}
      accessibilityLabel={roomSummary(room)}
      className={cn(
        "min-h-20 flex-1 gap-0.5 border px-3 py-2.5",
        isEmpty
          ? "border-dashed border-brand bg-transparent"
          : "border-transparent bg-highlight web:hover:bg-highlight/80",
        isOver && "border-solid border-accent bg-highlight",
      )}
      testID={`room-${room.id}`}
    >
      <Head room={room} />
      <Text
        tone={isEmpty ? "accent" : "primary"}
        weight={isEmpty ? "medium" : "normal"}
        numberOfLines={3}
        className="text-sm"
      >
        {roomLine(room)}
      </Text>
    </Card>
  );
}
