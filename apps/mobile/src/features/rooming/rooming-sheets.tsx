import type { RoomOnBoard, WeddingProjectSummary, WeddingRooming } from "@ampm/core";
import { ConfirmSheet } from "@ampm/ui";

import { useLast } from "@/features/weddings/use-last";

import { guestsWithoutRoom, linesOfRoom } from "./days-without-room";
import { PlaceSheet, type Placing } from "./place-sheet";
import { RoomCheckInSheet } from "./room-check-in-sheet";
import { RoomingListsSheet } from "./rooming-lists-sheet";
import { RoomFormSheet } from "./room-form-sheet";
import { RoomSheet } from "./room-sheet";
import { inWords } from "./rooming.format";
import { takeOffWords, useRoomChanges } from "./use-room-changes";
import type { RoomingPermissions } from "./use-rooming-permissions";
import { WithoutRoomSheet } from "./without-room-sheet";

/** Which sheet is open, and on what: one at a time. */
export type RoomingSheet =
  | { readonly sheet: "room"; readonly roomId: string }
  | { readonly sheet: "form"; readonly target: RoomOnBoard | "new" }
  | { readonly sheet: "place"; readonly placing: Placing }
  | { readonly sheet: "take-off"; readonly room: RoomOnBoard }
  | { readonly sheet: "check-in"; readonly room: RoomOnBoard }
  | { readonly sheet: "without-room" }
  | { readonly sheet: "lists" };

interface TakeOffProps {
  readonly projectId: string;
  readonly room: RoomOnBoard | null;
  readonly onClose: () => void;
}

function TakeOffSheet({ projectId, room, onClose }: TakeOffProps) {
  const shown = useLast(room);
  const { takeOff, isPending } = useRoomChanges(projectId, onClose);
  if (!shown) return null;
  return (
    <ConfirmSheet
      open={room !== null}
      onClose={onClose}
      title={`Take ${inWords(shown)} off the board?`}
      description={takeOffWords(shown)}
      confirmLabel="Take it off"
      destructive
      loading={isPending}
      onConfirm={() => takeOff(shown)}
      testID="room-take-off-sheet"
    />
  );
}

export interface RoomingSheetsProps {
  readonly projectId: string;
  /** Unknown for a wedding that is over, whose rooms nobody changes. */
  readonly wedding: WeddingProjectSummary | undefined;
  readonly board: WeddingRooming;
  readonly rights: RoomingPermissions;
  readonly open: RoomingSheet | null;
  readonly onOpen: (sheet: RoomingSheet | null) => void;
}

/** The room that was pressed, with the way from it to the other sheets. */
function OpenedRoom({ projectId, board, rights, open, onOpen }: RoomingSheetsProps) {
  const opened = open?.sheet === "room" ? open.roomId : null;
  const room = board.rooms.find(({ id }) => id === opened) ?? null;
  const hotel = board.hotels.find(({ id }) => id === room?.hotelId);
  return (
    <RoomSheet
      projectId={projectId}
      room={room}
      hotelName={board.hotels.length > 1 ? hotel?.name : undefined}
      rights={rights}
      withoutRoom={linesOfRoom(guestsWithoutRoom(board), opened ?? "")}
      onClose={() => onOpen(null)}
      onEdit={(target) => onOpen({ sheet: "form", target })}
      onMove={(from, person) => onOpen({ sheet: "place", placing: { from, person } })}
      onTakeOff={(target) => onOpen({ sheet: "take-off", room: target })}
      onCheckIn={(target) => onOpen({ sheet: "check-in", room: target })}
    />
  );
}

/** What is asked about one room before it is done: that it comes off the board, and which number the desk gave. */
function OfOneRoom({ projectId, open, onOpen }: RoomingSheetsProps) {
  const roomOf = (sheet: "take-off" | "check-in") => (open?.sheet === sheet ? open.room : null);
  const close = (): void => onOpen(null);
  return (
    <>
      <TakeOffSheet projectId={projectId} room={roomOf("take-off")} onClose={close} />
      <RoomCheckInSheet projectId={projectId} room={roomOf("check-in")} onClose={close} />
    </>
  );
}

/**
 * Every sheet of the rooming board. A room is read from the board as it now stands, so its sheet follows a change.
 *
 *   <RoomingSheets {...{ projectId, wedding, board, rights, open }} onOpen={setOpen} />
 */
export function RoomingSheets(props: RoomingSheetsProps) {
  const { projectId, wedding, board, rights, open, onOpen } = props;
  const close = () => onOpen(null);
  return (
    <>
      <OpenedRoom {...props} />
      <WithoutRoomSheet
        groups={guestsWithoutRoom(board)}
        isOpen={open?.sheet === "without-room"}
        onRoom={(roomId) => onOpen({ sheet: "room", roomId })}
        onClose={close}
      />
      {wedding ? (
        <RoomFormSheet
          wedding={wedding}
          board={board}
          target={open?.sheet === "form" ? open.target : null}
          onClose={close}
        />
      ) : null}
      <PlaceSheet
        projectId={projectId}
        placing={open?.sheet === "place" ? open.placing : null}
        rooms={board.rooms}
        onClose={close}
      />
      <OfOneRoom {...props} />
      <RoomingListsSheet
        projectId={projectId}
        isOpen={open?.sheet === "lists"}
        canTake={rights.canTakeLists}
        onClose={close}
      />
    </>
  );
}
