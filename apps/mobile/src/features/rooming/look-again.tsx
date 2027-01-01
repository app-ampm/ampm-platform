import type { RoomOnBoard } from "@ampm/core";
import { Button } from "@ampm/ui";

import { NotePanel } from "@/components/note-panel";

import { roomFault, roomName } from "./rooming.format";

export interface LookAgainProps {
  readonly rooms: readonly RoomOnBoard[];
  readonly onFix: (roomId: string) => void;
}

/**
 * What is wrong with the rooms (ARooming's "Two people, one bed"): the first that somebody has to look at, and how many
 * more there are. Nothing while all is well.
 *
 *   <LookAgain rooms={board.rooms} onFix={(roomId) => onOpen({ sheet: "room", roomId })} />
 */
export function LookAgain({ rooms, onFix }: LookAgainProps) {
  const [first, ...more] = rooms.filter((room) => roomFault(room) !== null);
  if (!first) return null;
  const others = more.length === 1 ? "1 more room needs" : `${more.length} more rooms need`;
  return (
    <NotePanel
      icon="alert-circle"
      title={roomFault(first) ?? ""}
      text={more.length > 0 ? `${others} a look too.` : "Move them, or take them out."}
      testID="rooming-look-again"
    >
      <Button
        variant="secondary"
        size="sm"
        className="self-start"
        onPress={() => onFix(first.id)}
        accessibilityLabel={`Fix it: ${roomName(first)}`}
        testID="rooming-fix"
      >
        Fix it
      </Button>
    </NotePanel>
  );
}
