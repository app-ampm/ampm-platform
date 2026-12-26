import { Callout } from "@ampm/ui";

import { countWithoutRoom, type GuestsWithoutRoom } from "./days-without-room";

export interface WithoutRoomNoteProps {
  readonly groups: readonly GuestsWithoutRoom[];
  readonly onOpen: () => void;
}

/**
 * Over the rooms: how many guests come before their room starts or go home after it ends, and the way to who they are.
 * Nothing while everybody has a room each night. Some sleep elsewhere first, so it is said quietly and stops nothing.
 *
 *   <WithoutRoomNote groups={guestsWithoutRoom(board)} onOpen={() => onOpen({ sheet: "without-room" })} />
 */
export function WithoutRoomNote({ groups, onOpen }: WithoutRoomNoteProps) {
  if (groups.length === 0) return null;
  return (
    <Callout
      kind="info"
      title={countWithoutRoom(groups)}
      action={{ label: "See who", onPress: onOpen }}
      testID="rooming-without-room"
    >
      They come before their room starts, or go home after it ends.
    </Callout>
  );
}
