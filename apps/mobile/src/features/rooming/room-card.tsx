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
  if (roomFault(room)) return <Icon name="alert-triangle" size="sm" tone="alert" />;
  if (room.status !== "confirmed") return null;
  return <Icon name="check-circle" size="sm" tone="success" />;
}

/**
 * One room of the board (Admin-Rooms): its number, how many of its beds are taken and who has it. An empty one is only
 * an outline, so the rooms still to fill stand out.
 *
 *   <RoomCard room={room} onPress={() => open(room.id)} onDropHome={putHere} />
 */
export function RoomCard({ room, onPress, onDropHome }: RoomCardProps) {
  const isEmpty = !isGivenOut(room);
  const { ref, isOver } = useDropPlace(room.keptFor === null ? onDropHome : undefined);
  const beds = bedsWords(room);
  return (
    <Card
      ref={ref}
      tone={isEmpty ? "flat" : "paper"}
      padding="sm"
      onPress={onPress}
      accessibilityLabel={roomSummary(room)}
      className={cn(
        "min-h-24 gap-1",
        isEmpty && "border border-dashed border-field-edge bg-transparent",
        isOver && "border-2 border-solid border-accent",
      )}
      testID={`room-${room.id}`}
    >
      <Row gap={2} align="center">
        <Text variant="heading" numberOfLines={1} className="min-w-0 flex-1 text-xl">
          {room.number ?? "No number"}
        </Text>
        <Mark room={room} />
        {beds && !isEmpty ? (
          <Text weight="semibold" className="text-sm">
            {beds}
          </Text>
        ) : null}
      </Row>
      <Text tone="muted" numberOfLines={2} className="text-md">
        {roomLine(room)}
      </Text>
    </Card>
  );
}
