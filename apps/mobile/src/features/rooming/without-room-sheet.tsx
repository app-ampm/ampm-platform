import { ListItem, Sheet, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";

import { homesOf, withoutRoomLine, type GuestsWithoutRoom } from "./days-without-room";
import { whoWords } from "./rooming.format";

export interface WithoutRoomSheetProps {
  readonly groups: readonly GuestsWithoutRoom[];
  readonly isOpen: boolean;
  readonly onRoom: (roomId: string) => void;
  readonly onClose: () => void;
}

/**
 * Who has a night without a room (TW-55, D-396), the earliest first. A press opens their room, where its nights are
 * changed.
 *
 *   <WithoutRoomSheet groups={guestsWithoutRoom(board)} isOpen={isOpen} onRoom={openRoom} onClose={close} />
 */
export function WithoutRoomSheet({ groups, isOpen, onRoom, onClose }: WithoutRoomSheetProps) {
  return (
    <Sheet
      open={isOpen}
      onClose={onClose}
      title="A night without a room"
      testID="without-room-sheet"
    >
      <Text tone="muted">
        Give them the room for that night too, or leave it if they sleep elsewhere then.
      </Text>
      <RowList>
        {groups.map((group) => (
          <ListItem
            key={group.key}
            title={whoWords(group.people)}
            subtitle={`${homesOf(group)}. ${withoutRoomLine(group)}`}
            tone="plain"
            showChevron
            onPress={() => onRoom(group.room.id)}
            testID={`without-room-${group.room.id}`}
          />
        ))}
      </RowList>
    </Sheet>
  );
}
