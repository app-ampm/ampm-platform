import { indiaDay, type RoomOnBoard, type RoomPerson } from "@ampm/core";
import { Button, Icon, Row, Sheet, Stack, Text } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { RowList } from "@/components/row-list";
import { StatusMark } from "@/components/status-mark";
import { useMinute } from "@/features/inbox/use-minute";
import { useLast } from "@/features/weddings/use-last";
import { stayLine } from "@/features/wedding-rooms/rooms.format";

import { DeskButtons, type DeskButtonsProps } from "./desk-buttons";
import { deskWords } from "./room-desk.format";
import {
  bedsWords,
  isGivenOut,
  leaversOf,
  placeWords,
  roomFault,
  roomName,
  roomStatus,
} from "./rooming.format";
import { StandingChip } from "./standing-chip";
import { useRoomChanges } from "./use-room-changes";
import type { RoomingPermissions } from "./use-rooming-permissions";

export interface RoomSheetProps {
  readonly projectId: string;
  /** The room that is open; null while the sheet is closed. */
  readonly room: RoomOnBoard | null;
  readonly hotelName: string | undefined;
  readonly rights: RoomingPermissions;
  /** Who of it comes before it starts, or goes home after it ends, a sentence each. */
  readonly withoutRoom?: readonly string[] | undefined;
  readonly onClose: () => void;
  readonly onEdit: (room: RoomOnBoard) => void;
  readonly onMove: (room: RoomOnBoard, person: RoomPerson) => void;
  readonly onTakeOff: (room: RoomOnBoard) => void;
  /** Its guests stand at the hotel's desk. */
  readonly onCheckIn: (room: RoomOnBoard) => void;
}

interface PersonProps {
  readonly person: RoomPerson;
  /** Left out for whoever may only read, and once they have come. */
  readonly onMove: (() => void) | undefined;
  readonly onTakeOut: (() => void) | undefined;
}

/** Another room for somebody, or none. One who is off the guest list goes nowhere else. */
function PersonMoves({ person: { name, standing, guestId }, onMove, onTakeOut }: PersonProps) {
  return (
    <>
      {onMove && standing !== "gone" ? (
        <Button
          variant="link"
          size="sm"
          onPress={onMove}
          accessibilityLabel={`Move ${name} to another room`}
          testID={`room-move-${guestId}`}
        >
          Move
        </Button>
      ) : null}
      {onTakeOut ? (
        <Button
          variant="link"
          size="sm"
          onPress={onTakeOut}
          accessibilityLabel={`Take ${name} out of the room`}
          testID={`room-take-out-${guestId}`}
        >
          Take out
        </Button>
      ) : null}
    </>
  );
}

function Person(props: PersonProps) {
  const { person } = props;
  return (
    <Row
      gap={3}
      align="center"
      wrap
      className="border-t border-subtle py-2"
      testID={`room-person-${person.guestId}`}
    >
      <Stack gap={0} className="min-w-36 flex-1">
        <Text weight="semibold" tone="primary">
          {person.name}
        </Text>
        <Text className="text-md">{person.household.name}</Text>
      </Stack>
      <StandingChip person={person} />
      <PersonMoves {...props} />
    </Row>
  );
}

interface PeopleProps extends Pick<RoomSheetProps, "onMove"> {
  readonly room: RoomOnBoard;
  readonly canChange: boolean;
  readonly onTakeOut: (person: RoomPerson) => void;
}

function People({ room, canChange, onMove, onTakeOut }: PeopleProps) {
  const { people, keptFor } = room;
  if (people.length === 0) {
    const none =
      keptFor === null ? "Nobody is in it yet." : "Nobody is put in it while it is kept.";
    return <Text>{none}</Text>;
  }
  return (
    <RowList>
      {people.map((person) => (
        <Person
          key={person.guestId}
          person={person}
          onMove={canChange ? () => onMove(room, person) : undefined}
          onTakeOut={canChange ? () => onTakeOut(person) : undefined}
        />
      ))}
    </RowList>
  );
}

/** What has to be put right in it. */
const Fault = ({ words }: { readonly words: string }) => (
  <Row gap={2.5} align="start">
    <Icon name="alert-circle" size="sm" tone="accent" className="mt-1" />
    <Text weight="semibold" tone="accent" className="min-w-0 flex-1">
      {words}
    </Text>
  </Row>
);

const fact = (key: string, label: string, value: string | null): readonly FactRow[] =>
  value === null ? [] : [{ key, label, value }];

function factsOf(room: RoomOnBoard, hotelName: string | undefined, now: Date): readonly FactRow[] {
  return [
    ...fact("desk", "At the hotel", deskWords(room, now)),
    ...fact("place", "Where", [placeWords(room), hotelName].filter(Boolean).join(", ")),
    ...fact("nights", "Nights", stayLine(room)),
    ...fact("beds", "Beds taken", bedsWords(room)),
    ...fact("extra", "Extra beds", room.extraBeds > 0 ? String(room.extraBeds) : null),
    ...fact("step-free", "Step-free", room.isStepFree ? "Yes" : null),
    ...fact("kept", "Kept for", room.keptFor),
    ...fact("apart", "Booked apart", room.isApart ? "Not one of the rooms held" : null),
    ...fact("notes", "Notes", room.notes),
  ];
}

interface ActionsProps extends Pick<RoomSheetProps, "rights" | "onEdit" | "onTakeOff"> {
  readonly room: RoomOnBoard;
  /** Whether it is still the board's: once its guests have come, only the hotel's desk moves it. */
  readonly canChange: boolean;
  /** Left out for whoever does not check guests in. */
  readonly desk: DeskButtonsProps | undefined;
  readonly isPending: boolean;
  readonly onConfirm: () => void;
  readonly onTakeOut: (leaving: readonly RoomPerson[]) => void;
}

/** The one thing to do about it: whoever does not come leaves it, then it is confirmed, and then its guests come. */
function MainAction({
  room,
  rights,
  desk,
  isPending,
  onConfirm,
  onTakeOut,
}: Omit<ActionsProps, "canChange" | "onEdit" | "onTakeOff">) {
  const leavers = leaversOf(room);
  const single = leavers.length === 1 ? leavers[0]?.name : undefined;
  const main = { fullWidth: true, loading: isPending } as const;
  if (leavers.length > 0) {
    return (
      <Button {...main} onPress={() => onTakeOut(leavers)} testID="room-take-leavers-out">
        {`Take ${leavers.length > 2 ? `all ${leavers.length}` : (single ?? "both")} out`}
      </Button>
    );
  }
  if (desk && room.status === "confirmed") return <DeskButtons {...desk} isMain />;
  const canConfirm = rights.canConfirm && room.status === "proposed" && isGivenOut(room);
  if (!canConfirm || roomFault(room)) return null;
  return (
    <Button {...main} onPress={onConfirm} testID="room-confirm">
      Confirm this room
    </Button>
  );
}

function Actions(props: ActionsProps) {
  const { room, rights, canChange, desk, onEdit, onTakeOff } = props;
  if (!canChange) return desk ? <DeskButtons {...desk} isMain /> : null;
  return (
    <Stack gap={2}>
      <MainAction {...props} />
      <Row gap={3} justify="center" wrap>
        {rights.canChange ? (
          <Button variant="secondary" size="sm" onPress={() => onEdit(room)} testID="room-edit">
            Change the room
          </Button>
        ) : null}
        {rights.canTakeOff ? (
          <Button variant="link" size="sm" onPress={() => onTakeOff(room)} testID="room-take-off">
            Take it off the board
          </Button>
        ) : null}
      </Row>
    </Stack>
  );
}

/**
 * One room of the board, opened (TW-55, D-383): who is in it and whether they come, its nights and beds, and what may be
 * done with it. Changing it, moving somebody and taking it off open a sheet of their own.
 *
 *   <RoomSheet projectId={projectId} room={room} rights={rights} onClose={close} {...opens} />
 */
export function RoomSheet(props: RoomSheetProps) {
  const { projectId, hotelName, rights, withoutRoom = [], onClose } = props;
  const { onEdit, onMove, onTakeOff, onCheckIn } = props;
  const now = useMinute();
  const room = useLast(props.room);
  const { takeOut, confirm, isPending } = useRoomChanges(projectId);
  if (!room) return null;
  const canChange = rights.canChange && ["proposed", "confirmed"].includes(room.status);
  const fault = roomFault(room);
  const desk = rights.canCheckIn ? { projectId, room, today: indiaDay(now), onCheckIn } : undefined;
  return (
    <Sheet
      open={props.room !== null}
      onClose={onClose}
      asksBeforeClosing={false}
      title={roomName(room)}
      footer={
        canChange || desk ? (
          <Actions
            {...{ room, rights, canChange, desk, isPending, onEdit, onTakeOff }}
            onConfirm={() => confirm([room])}
            onTakeOut={(leaving) => takeOut(room, leaving)}
          />
        ) : undefined
      }
      testID="room-sheet"
    >
      <Stack gap={4}>
        {isGivenOut(room) ? <StatusMark {...roomStatus(room)} /> : null}
        {fault ? <Fault words={fault} /> : null}
        {withoutRoom.map((line) => (
          <Text key={line}>{line}</Text>
        ))}
        <People {...{ room, canChange, onMove }} onTakeOut={(person) => takeOut(room, [person])} />
        <FactRows items={factsOf(room, hotelName, now)} />
      </Stack>
    </Sheet>
  );
}
