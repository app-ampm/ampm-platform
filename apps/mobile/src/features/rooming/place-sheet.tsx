import { useState } from "react";

import { useSetHouseholdStay } from "@ampm/api-client";
import type { HomeWithoutRoom, RoomOnBoard, RoomPerson } from "@ampm/core";
import { Button, Checkbox, Select, Sheet, Stack, Text } from "@ampm/ui";

import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { roomOption, roomsFor } from "./room-groups";
import { homeWords, inWords } from "./rooming.format";
import { useRoomChanges } from "./use-room-changes";

type Person = Pick<RoomPerson, "guestId" | "name" | "ageBand">;

/** Whom to find a room for: a home of which some have none, or somebody who moves out of theirs. */
export type Placing =
  { readonly home: HomeWithoutRoom } | { readonly person: RoomPerson; readonly from: RoomOnBoard };

const peopleOf = (placing: Placing): readonly Person[] =>
  "home" in placing ? placing.home.people : [placing.person];
const nameOf = (placing: Placing): string =>
  "home" in placing
    ? placing.home.people.length === 1
      ? homeWords(placing.home)
      : placing.home.household.name
    : placing.person.name;

export interface PlaceSheetProps {
  readonly projectId: string;
  readonly placing: Placing | null;
  readonly rooms: readonly RoomOnBoard[];
  readonly onClose: () => void;
}

/** Who goes, which room, and the save of both. A new home begins with all of its people and no room. */
function usePlacing({ projectId, placing, rooms, onClose }: PlaceSheetProps) {
  const opened = useAtOpening(placing !== null, placing);
  const [left, setLeft] = useState<readonly string[]>([]);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [seen, setSeen] = useState(opened);
  if (seen !== opened) {
    setSeen(opened);
    setLeft([]);
    setRoomId(null);
  }
  const changes = useRoomChanges(projectId, onClose);
  const all = opened ? peopleOf(opened) : [];
  const going = all.filter(({ guestId }) => !left.includes(guestId));
  const from = opened && "from" in opened ? opened.from : null;
  const fitting = roomsFor(
    going,
    rooms.filter(({ id }) => id !== from?.id),
  );
  const room = fitting.find(({ id }) => id === roomId);
  const toggle = ({ guestId }: Person, isGoing: boolean): void =>
    setLeft(isGoing ? left.filter((id) => id !== guestId) : [...left, guestId]);
  const submit = (): void => {
    if (!room || !opened || going.length === 0) return;
    const who = going.length === 1 && going[0] ? going[0].name : nameOf(opened);
    changes.putIn(room, going, who, from !== null);
  };
  return { opened, all, going, left, toggle, fitting, room, setRoomId, submit, changes };
}

type PlacingState = ReturnType<typeof usePlacing>;

function Who({ all, left, toggle }: Pick<PlacingState, "all" | "left" | "toggle">) {
  if (all.length < 2) return null;
  return (
    <Stack gap={1} role="group" aria-label="Who goes in it">
      {all.map((person) => (
        <Checkbox
          key={person.guestId}
          label={person.name}
          description={person.ageBand === "infant" ? "A baby, who needs no bed" : undefined}
          checked={!left.includes(person.guestId)}
          onCheckedChange={(isGoing) => toggle(person, isGoing)}
          testID={`place-who-${person.guestId}`}
        />
      ))}
    </Stack>
  );
}

function Rooms({ going, fitting, room, setRoomId }: PlacingState) {
  if (going.length === 0) return <Text>Tick who goes in the room.</Text>;
  if (fitting.length === 0) {
    const split = going.length > 1 ? " Untick some to give them another room, or" : " You can";
    return (
      <Text testID="place-none">
        {`No room has enough free beds for them.${split} add a room or an extra bed.`}
      </Text>
    );
  }
  return (
    <Select
      label="Room"
      required
      searchable
      searchLabel="Find a room"
      noMatchesLabel="No room like that"
      placeholder="Choose one"
      value={room?.id ?? null}
      options={fitting.map(roomOption)}
      onChange={setRoomId}
      helpText="The ones that fit them best come first"
      testID="place-room"
    />
  );
}

/** That a home sleeps elsewhere, so that nobody looks for a room for it; or that it needs one after all. */
function NoRoomNeeded({
  projectId,
  home,
  onClose,
}: Pick<PlaceSheetProps, "projectId" | "onClose"> & { readonly home: HomeWithoutRoom }) {
  const setStay = useSetHouseholdStay(projectId);
  const send = useSheetChange(onClose);
  const isElsewhere = home.needsRoom === "no";
  const name = home.household.name;
  const save = (): void => {
    if (setStay.isPending) return;
    const stay = { needsRoom: isElsewhere ? "unknown" : "no", wishes: home.wishes } as const;
    const title = isElsewhere ? `${name}: waiting for a room` : `${name}: no room needed`;
    send(setStay, { householdId: home.household.id, stay }, () => ({ title, tone: "success" }));
  };
  return (
    <Button
      variant="link"
      size="sm"
      className="self-center"
      loading={setStay.isPending}
      onPress={save}
      testID="place-not-needed"
    >
      {isElsewhere ? "They need a room after all" : "They sleep elsewhere"}
    </Button>
  );
}

/**
 * Give a home a room, or somebody another one (TW-55, D-383): who goes, then the rooms with a bed for each of them. AMPM
 * chooses; nothing is filled in by itself (Q19).
 *
 *   <PlaceSheet projectId={projectId} placing={{ home }} rooms={board.rooms} onClose={close} />
 */
export function PlaceSheet(props: PlaceSheetProps) {
  const state = usePlacing(props);
  const placing = useLast(state.opened);
  if (!placing) return null;
  const { changes, room, submit } = state;
  const home = "home" in placing ? placing.home : null;
  const title = home ? `A room for ${nameOf(placing)}` : `Move ${nameOf(placing)}`;
  return (
    <Sheet
      open={props.placing !== null}
      onClose={props.onClose}
      asksBeforeClosing={false}
      title={title}
      footer={
        <Stack gap={2} align="center">
          <Button
            fullWidth
            disabled={!room}
            loading={changes.isPending}
            onPress={submit}
            testID="place-submit"
          >
            {room ? `Put them in ${inWords(room)}` : "Put them there"}
          </Button>
          {home ? (
            <NoRoomNeeded projectId={props.projectId} home={home} onClose={props.onClose} />
          ) : null}
        </Stack>
      }
      testID="place-sheet"
    >
      <Stack gap={4}>
        {home?.wishes ? <Text>{`They asked: ${home.wishes}`}</Text> : null}
        <Who {...state} />
        <Rooms {...state} />
      </Stack>
    </Sheet>
  );
}
