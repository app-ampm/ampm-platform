import type { RoomOnBoard } from "@ampm/core";
import { Button, Row, Stack } from "@ampm/ui";

import { nextAtDesk, TAKES_KEY, wayBack } from "./room-desk.format";
import { roomName } from "./rooming.format";
import { useRoomDesk } from "./use-room-desk";

export interface DeskButtonsProps {
  readonly projectId: string;
  readonly room: RoomOnBoard;
  readonly today: string;
  /** Asks for the number the desk gives them, in a sheet of its own. */
  readonly onCheckIn: (room: RoomOnBoard) => void;
  /** The room is what the sheet is about, so that its next step is the gold button. */
  readonly isMain?: boolean;
}

interface StepProps extends DeskButtonsProps {
  readonly desk: ReturnType<typeof useRoomDesk>;
}

const MAIN = { fullWidth: true } as const;
const SMALL = { variant: "secondary", size: "sm" } as const;

/** The key is given out, or comes back. */
function NextStep({ room, today, onCheckIn, isMain, desk: { move, isPending } }: StepProps) {
  const next = nextAtDesk(room, today);
  if (next === null) return null;
  const isArrival = next === "check-in";
  const said = isArrival ? "Check in" : "Check out";
  return (
    <Button
      {...(isMain ? MAIN : SMALL)}
      icon={isArrival ? "key" : undefined}
      loading={isPending}
      onPress={() => (isArrival ? onCheckIn(room) : move(room, TAKES_KEY))}
      accessibilityLabel={`${said}: ${roomName(room)}`}
      testID={`desk-${next}-${room.id}`}
    >
      {said}
    </Button>
  );
}

function TakeBack({ room, isMain, desk: { move, isPending } }: StepProps) {
  const back = wayBack(room);
  if (!back) return null;
  return (
    <Button
      variant="link"
      size="sm"
      className={isMain ? "self-center" : undefined}
      disabled={isPending}
      onPress={() => move(room, back.move)}
      accessibilityLabel={`${back.label}: ${roomName(room)}`}
      testID={`desk-back-${room.id}`}
    >
      {back.label}
    </Button>
  );
}

/**
 * What the hotel's desk does next with a room, and the way back of what was pressed by mistake (D-423). Nothing for a
 * room that isn't theirs today. Drawn only for whoever may (`useMayCheckIn`).
 *
 *   {mayCheckIn ? <DeskButtons {...{ projectId, room, today }} onCheckIn={setRoom} /> : null}
 */
export function DeskButtons(props: DeskButtonsProps) {
  const { projectId, room, today, isMain } = props;
  const desk = useRoomDesk(projectId);
  if (nextAtDesk(room, today) === null && wayBack(room) === null) return null;
  const buttons = (
    <>
      <NextStep {...props} desk={desk} />
      <TakeBack {...props} desk={desk} />
    </>
  );
  if (isMain) return <Stack gap={2}>{buttons}</Stack>;
  return (
    <Row gap={3} align="center" wrap>
      {buttons}
    </Row>
  );
}
