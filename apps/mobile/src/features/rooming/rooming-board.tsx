import { useRef, useState } from "react";

import type {
  HomesWithoutRoomPage,
  HomeWithoutRoom,
  RoomOnBoard,
  WeddingRooming,
} from "@ampm/core";
import { Button, EmptyState, Stack } from "@ampm/ui";

import { ActionBanner } from "@/components/action-banner";
import { Halves } from "@/features/guests/halves";
import { weddingRoomsHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { guestsWithoutRoom } from "./days-without-room";
import { RoomFloors } from "./room-floors";
import { roomsFor } from "./room-groups";
import { RoomlessPanel } from "./roomless-panel";
import { roomFault, roomName } from "./rooming.format";
import type { RoomingSheet } from "./rooming-sheets";
import { useRoomChanges } from "./use-room-changes";
import type { RoomingPermissions } from "./use-rooming-permissions";
import { WithoutRoomNote } from "./without-room-note";

export interface RoomingBoardProps {
  readonly projectId: string;
  readonly board: WeddingRooming;
  readonly counts: HomesWithoutRoomPage["counts"] | undefined;
  readonly rights: RoomingPermissions;
  readonly onOpen: (sheet: RoomingSheet) => void;
}

interface LookAgainProps {
  readonly rooms: readonly RoomOnBoard[];
  readonly onFix: (roomId: string) => void;
}

/** The first room somebody has to look at, and how many more there are. */
function LookAgain({ rooms, onFix }: LookAgainProps) {
  const [first, ...more] = rooms.filter((room) => roomFault(room) !== null);
  if (!first) return null;
  const others = more.length === 1 ? "1 more room needs" : `${more.length} more rooms need`;
  return (
    <ActionBanner
      icon="alert-triangle"
      title={roomFault(first) ?? ""}
      action={
        <Button
          variant="ink"
          size="sm"
          onPress={() => onFix(first.id)}
          accessibilityLabel={`Fix it: ${roomName(first)}`}
          testID="rooming-fix"
        >
          Fix it
        </Button>
      }
      testID="rooming-look-again"
    >
      {more.length > 0 ? `${others} a look too.` : "Move them, or take them out."}
    </ActionBanner>
  );
}

function NoRooms({ projectId, board, rights, onOpen }: RoomingBoardProps) {
  const link = usePageLink();
  if (board.held.length === 0) {
    return (
      <EmptyState
        icon="bed"
        title="No rooms held yet"
        description="Write down which rooms the hotel holds for this wedding. Then put them here and give them out."
        action={{ label: "See the wedding’s rooms", ...link(weddingRoomsHref(projectId)) }}
        testID="rooming-none-held"
      />
    );
  }
  const onAdd = () => onOpen({ sheet: "form", target: "new" });
  return (
    <EmptyState
      icon="bed"
      title="No rooms on the board yet"
      description="Put the hotel’s rooms here, with their numbers or without, and give them out one by one."
      action={
        rights.canAdd ? { label: "Add rooms", variant: "primary", onPress: onAdd } : undefined
      }
      testID="rooming-none"
    />
  );
}

/**
 * What the mouse carries, and what letting it go on a room does: the home goes in when the room has a bed for each of
 * them, else the sheet opens where some can go in another.
 */
function useCarriedHome({ projectId, onOpen }: Pick<RoomingBoardProps, "projectId" | "onOpen">) {
  const carried = useRef<HomeWithoutRoom | null>(null);
  const { putIn } = useRoomChanges(projectId);
  const carry = (home: HomeWithoutRoom): void => {
    carried.current = home;
  };
  const letGo = (room: RoomOnBoard): void => {
    const home = carried.current;
    carried.current = null;
    if (!home) return;
    if (roomsFor(home.people, [room]).length > 0) putIn(room, home.people, home.household.name);
    else onOpen({ sheet: "place", placing: { home } });
  };
  return { carry, letGo };
}

interface RoomsHalfProps extends RoomingBoardProps {
  /** A home the mouse let go on a room. */
  readonly onDropHome: (room: RoomOnBoard) => void;
}

/** The rooms by wing and floor, or how the first of them come here. */
function RoomsHalf({ onDropHome, ...props }: RoomsHalfProps) {
  const { projectId, board, rights, onOpen } = props;
  const { confirm, isConfirming } = useRoomChanges(projectId);
  const [wing, setWing] = useState<string | null>(null);
  if (board.rooms.length === 0) return <NoRooms {...props} />;
  return (
    <RoomFloors
      board={board}
      wingKey={wing}
      onWing={setWing}
      onOpen={({ id }) => onOpen({ sheet: "room", roomId: id })}
      onDropHome={rights.canChange ? onDropHome : undefined}
      onConfirm={rights.canConfirm ? confirm : undefined}
      isConfirming={isConfirming}
    />
  );
}

/**
 * The rooming board itself (Admin-Rooms, TW-55, D-383): what needs a look on top, then who has no room yet beside the
 * rooms by wing and floor.
 *
 *   <RoomingBoard {...{ projectId, board, counts, rights }} onOpen={open} />
 */
export function RoomingBoard(props: RoomingBoardProps) {
  const { projectId, board, counts, rights, onOpen } = props;
  const { carry, letGo } = useCarriedHome(props);
  const pick = (home: HomeWithoutRoom): void => onOpen({ sheet: "place", placing: { home } });
  const rooms = <RoomsHalf {...props} onDropHome={letGo} />;
  if (!rights.canReadWaiting) return rooms;
  const waiting = (
    <RoomlessPanel
      key={`waiting-${projectId}`}
      projectId={projectId}
      counts={counts}
      onPick={rights.canChange ? pick : undefined}
      onDrag={rights.canChange ? carry : undefined}
    />
  );
  return (
    <Stack gap={4.5}>
      {rights.canChange ? (
        <>
          <LookAgain rooms={board.rooms} onFix={(roomId) => onOpen({ sheet: "room", roomId })} />
          <WithoutRoomNote
            groups={guestsWithoutRoom(board)}
            onOpen={() => onOpen({ sheet: "without-room" })}
          />
        </>
      ) : null}
      <Halves
        halves={[
          { value: "waiting", label: "No room yet", ratio: 1, content: waiting },
          { value: "rooms", label: "Rooms", ratio: 2, content: rooms },
        ]}
        testID="rooming-half"
      />
    </Stack>
  );
}
