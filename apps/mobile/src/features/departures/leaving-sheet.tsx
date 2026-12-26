import { useState } from "react";

import { journeyWithCity, type LeavingPerson, type RoomOnBoard } from "@ampm/core";
import { Button, Row, Sheet, Stack, Text } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { RingButton } from "@/components/ring-button";
import { roomWords } from "@/features/arrivals/arrivals.format";
import { carFacts } from "@/features/cars/car-facts";
import { householdHref } from "@/features/guests/guests.format";
import { useDeskRooms } from "@/features/rooming/use-desk-rooms";
import { timeWords, travelHref } from "@/features/travel/travel.format";
import { useLast } from "@/features/weddings/use-last";
import { usePageLink } from "@/navigation/use-page-link";

import { keyWords, NO_WAY_HOME } from "./departures.format";
import type { Leaving } from "./leaving";
import { useDeparted } from "./use-departed";
import { WhoLeaves } from "./who-leaves";

/** What takes them home and when. */
function wayFacts({ home, journey }: Leaving): readonly FactRow[] {
  if (home.journeyId === null) return [{ key: "by", label: "Going home by", value: NO_WAY_HOME }];
  if (!journey) return [];
  return [
    { key: "by", label: "Going home by", value: journeyWithCity(journey) },
    { key: "time", label: "Time", value: timeWords(journey) },
  ];
}

/** Each room they slept in, and whether its key is back; nothing for whoever may not read them. */
const roomFacts = ({ home: { rooms, date } }: Leaving): readonly FactRow[] =>
  (rooms ?? []).map((room, at) => ({
    key: `room-${at}`,
    label: "Room",
    value: roomWords([room]),
    detail: [room.number && room.kind, room.hotel, keyWords(room, date)].filter(Boolean).join(". "),
  }));

function ringFacts({ home: { ring } }: Leaving): readonly FactRow[] {
  if (!ring) return [];
  const { name, phone } = ring;
  const trailing = <RingButton name={name} phone={phone} testID="leaving-ring" />;
  return [{ key: "ring", label: "Call them", value: name, detail: phone, trailing }];
}

export interface LeavingSheetProps {
  readonly projectId: string;
  /** The household that was pressed, as it now stands; null while the sheet is closed. */
  readonly leaving: Leaving | null;
  /** Whether they may say who has left. */
  readonly canMark: boolean;
  readonly onClose: () => void;
  /** They stand at the hotel's desk after all, without a key yet. */
  readonly onCheckIn: (room: RoomOnBoard) => void;
}

interface OpenProps extends LeavingSheetProps {
  readonly leaving: Leaving;
}

/** The pages with more of them. */
function Elsewhere({ projectId, leaving }: OpenProps) {
  const link = usePageLink();
  return (
    <Row gap={4} wrap>
      <Button
        variant="link"
        size="sm"
        {...link(householdHref(projectId, leaving.home.household.id))}
        testID="leaving-household"
      >
        Open the household
      </Button>
      <Button variant="link" size="sm" {...link(travelHref(projectId))} testID="leaving-travel">
        Travel and cars
      </Button>
    </Row>
  );
}

/** Whom the footer's buttons speak of: everybody still here, less those whose tick was taken off. */
function useTicked({ leaving, canMark }: OpenProps) {
  const [off, setOff] = useState<readonly string[]>([]);
  const isChoice = canMark && leaving.here.length > 1;
  const ticked = leaving.here.filter(({ guestId }) => !isChoice || !off.includes(guestId));
  const tick = ({ guestId }: LeavingPerson, isTicked: boolean): void =>
    setOff((ids) => (isTicked ? ids.filter((id) => id !== guestId) : [...ids, guestId]));
  return { ticked, isChoice, tick };
}

interface ActionsProps extends OpenProps {
  readonly ticked: readonly LeavingPerson[];
}

function Actions({ projectId, leaving, ticked, onClose }: ActionsProps) {
  const { say, isPending } = useDeparted(projectId, onClose);
  const isAll = ticked.length === leaving.here.length;
  const nobody = ticked.length === 0;
  return (
    <Stack gap={2}>
      <Button
        fullWidth
        icon="check"
        loading={isPending}
        disabled={nobody}
        onPress={() => say(leaving, ticked, "left")}
        testID="leaving-left"
      >
        {isAll || nobody ? "They’ve left" : `${ticked.length} of them left`}
      </Button>
      <Button
        variant="link"
        size="sm"
        className="self-center"
        disabled={nobody || isPending}
        onPress={() => say(leaving, ticked, "never_came")}
        testID="leaving-never-came"
      >
        {isAll || nobody ? "They never came" : `${ticked.length} of them never came`}
      </Button>
    </Stack>
  );
}

function OpenSheet(props: OpenProps & { readonly isOpen: boolean }) {
  const { projectId, leaving, canMark, isOpen, onClose, onCheckIn } = props;
  const { household, people, rooms } = leaving.home;
  const { ticked, isChoice, tick } = useTicked(props);
  const { say } = useDeparted(projectId);
  const party = { householdId: household.id, guestIds: people.map(({ guestId }) => guestId) };
  const atDesk = useDeskRooms(projectId, rooms?.length ? party : null, onCheckIn);
  const facts = [
    ...wayFacts(leaving),
    ...carFacts({ cars: leaving.cars, direction: "departure", isOver: leaving.here.length === 0 }),
    ...(atDesk ?? roomFacts(leaving)),
    ...ringFacts(leaving),
  ];
  return (
    <Sheet
      open={isOpen}
      onClose={onClose}
      title={household.name}
      footer={
        canMark && leaving.here.length > 0 ? <Actions {...props} ticked={ticked} /> : undefined
      }
      testID="leaving-sheet"
    >
      <Stack gap={3}>
        <WhoLeaves
          leaving={leaving}
          ticked={isChoice ? ticked : null}
          onTick={tick}
          onTakeBack={canMark ? (person) => say(leaving, [person], null) : undefined}
        />
        <FactRows items={facts} />
        {leaving.journey?.notes ? <Text tone="muted">{leaving.journey.notes}</Text> : null}
        <Elsewhere {...props} />
      </Stack>
    </Sheet>
  );
}

/**
 * One household that goes home (TW-55, D-424): who of it is still here, what takes them, their rooms and whom to ring, with
 * the way to say that all or some have left or never came, and to take that back.
 *
 *   <LeavingSheet {...{ projectId, leaving, canMark, onCheckIn }} onClose={close} />
 */
export function LeavingSheet(props: LeavingSheetProps) {
  const shown = useLast(props.leaving);
  if (!shown) return null;
  return <OpenSheet key={shown.key} {...props} leaving={shown} isOpen={props.leaving !== null} />;
}
