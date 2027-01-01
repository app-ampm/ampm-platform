import { Button } from "@ampm/ui";

import { NotePanel } from "@/components/note-panel";

import { countWithoutRoom, type GuestsWithoutRoom } from "./days-without-room";

export interface WithoutRoomNoteProps {
  readonly groups: readonly GuestsWithoutRoom[];
  readonly onOpen: () => void;
}

/**
 * Beside the rooms: how many guests come before their room starts or go home after it ends, and the way to who they are.
 * Nothing while everybody has a room each night. Some sleep elsewhere first, so it is said quietly and stops nothing.
 *
 *   <WithoutRoomNote groups={guestsWithoutRoom(board)} onOpen={() => onOpen({ sheet: "without-room" })} />
 */
export function WithoutRoomNote({ groups, onOpen }: WithoutRoomNoteProps) {
  if (groups.length === 0) return null;
  return (
    <NotePanel
      icon="moon"
      title={countWithoutRoom(groups)}
      text="They come before their room starts, or go home after it ends."
      testID="rooming-without-room"
    >
      <Button variant="link" size="sm" className="self-start" onPress={onOpen}>
        See who
      </Button>
    </NotePanel>
  );
}
