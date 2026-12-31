import { useRef, useState, type ComponentRef, type RefObject } from "react";
import { View } from "react-native";

import type {
  HomesWithoutRoomPage,
  HomeWithoutRoom,
  RoomOnBoard,
  WeddingProjectSummary,
  WeddingRooming,
} from "@ampm/core";
import { Button, EmptyState, useLayoutAt, useScrollToPart } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { weddingRoomsHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { guestsWithoutRoom } from "./days-without-room";
import { HeldRoomsPanel } from "./held-rooms-panel";
import { LookAgain } from "./look-again";
import { RoomFloors } from "./room-floors";
import { roomsFor } from "./room-groups";
import { RoomlessPanel } from "./roomless-panel";
import type { RoomingSheet } from "./rooming-sheets";
import { useRoomChanges } from "./use-room-changes";
import type { RoomingPermissions } from "./use-rooming-permissions";
import { WithoutRoomNote } from "./without-room-note";

type Part = RefObject<ComponentRef<typeof View> | null>;

export interface RoomingBoardProps {
  readonly projectId: string;
  /** Unknown for a wedding that is over. */
  readonly wedding: WeddingProjectSummary | undefined;
  readonly board: WeddingRooming;
  readonly counts: HomesWithoutRoomPage["counts"] | undefined;
  readonly rights: RoomingPermissions;
  readonly onOpen: (sheet: RoomingSheet) => void;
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

interface RoomsProps extends RoomingBoardProps {
  /** A home the mouse let go on a room. */
  readonly onDropHome: (room: RoomOnBoard) => void;
}

/** The rooms by wing, kind and floor, or how the first of them come here. */
function Rooms({ onDropHome, ...props }: RoomsProps) {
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

/** What is wrong with the rooms, for whoever may put it right. */
function ToPutRight({ board, rights, onOpen }: RoomingBoardProps) {
  if (!rights.canChange) return null;
  return (
    <>
      <LookAgain rooms={board.rooms} onFix={(roomId) => onOpen({ sheet: "room", roomId })} />
      <WithoutRoomNote
        groups={guestsWithoutRoom(board)}
        onOpen={() => onOpen({ sheet: "without-room" })}
      />
    </>
  );
}

/** On a phone the rooms come first: how many still wait for one, and the way down to them. */
function ToWaiting({ guests, part }: { readonly guests: number; readonly part: Part }) {
  const scrollTo = useScrollToPart();
  const isBeside = useLayoutAt("lg");
  if (isBeside || guests === 0) return null;
  return (
    <Button
      variant="link"
      size="sm"
      className="self-start"
      onPress={() => scrollTo(part)}
      testID="rooming-to-waiting"
    >
      {guests === 1 ? "See who has no room yet" : `See the ${guests} without a room`}
    </Button>
  );
}

/**
 * The rooming board itself (ARooming, TW-55, D-383): the rooms by wing, kind and floor, and beside them who has no room
 * yet, what needs a look, and what only the team sees of the rooms the hotels hold.
 *
 *   <RoomingBoard {...{ projectId, wedding, board, counts, rights }} onOpen={open} />
 */
export function RoomingBoard(props: RoomingBoardProps) {
  const { projectId, wedding, board, counts, rights, onOpen } = props;
  const { carry, letGo } = useCarriedHome(props);
  const waiting: Part = useRef(null);
  const pick = (home: HomeWithoutRoom): void => onOpen({ sheet: "place", placing: { home } });
  const hasRooms = board.rooms.length > 0;
  return (
    <PageColumns
      look="close"
      ratio={2.1}
      main={
        <>
          {rights.canReadWaiting && hasRooms ? (
            <ToWaiting guests={counts?.guests ?? 0} part={waiting} />
          ) : null}
          <Rooms {...props} onDropHome={letGo} />
        </>
      }
      side={
        <>
          {rights.canReadWaiting ? (
            <View ref={waiting}>
              <RoomlessPanel
                key={`waiting-${projectId}`}
                projectId={projectId}
                counts={counts}
                onPick={rights.canChange ? pick : undefined}
                onDrag={rights.canChange ? carry : undefined}
              />
            </View>
          ) : null}
          <ToPutRight {...props} />
          {wedding ? <HeldRoomsPanel wedding={wedding} /> : null}
        </>
      }
    />
  );
}
