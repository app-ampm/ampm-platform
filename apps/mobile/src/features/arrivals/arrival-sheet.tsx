import { journeyWithCity, lateWords, stillTravelling, type RoomOnBoard } from "@ampm/core";
import { Button, Row, Sheet, Stack, Text } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { RingButton } from "@/components/ring-button";
import { householdHref } from "@/features/guests/guests.format";
import { expectedWords, isLateNews, timeWords, travelHref } from "@/features/travel/travel.format";
import { useLast } from "@/features/weddings/use-last";
import { usePageLink } from "@/navigation/use-page-link";

import { useArrivalRooms } from "./arrival-rooms";
import { carFault, hereSince, roomWords } from "./arrivals.format";
import type { Arriving } from "./arriving";
import { useMarkHere } from "./use-mark-here";

/** What they come on and when, as it stands now. */
function comingFacts({ journey }: Arriving): readonly FactRow[] {
  const { lateBy } = journey;
  const since = hereSince(journey);
  return [
    { key: "on", label: "Coming by", value: journeyWithCity(journey) },
    {
      ...{ key: "time", label: "Time" },
      value: expectedWords(journey) ?? timeWords(journey),
      detail: lateBy === null ? undefined : `${lateWords(lateBy)}, was ${timeWords(journey)}`,
    },
    ...(since === null ? [] : [{ key: "here", label: "Here since", value: since }]),
    {
      ...{ key: "who", label: "Who" },
      value: stillTravelling(journey)
        .map(({ name }) => name)
        .join(", "),
    },
  ];
}

/** Each room they sleep in, or that they have none; nothing for whoever may not read them. */
function roomFacts({ home }: Arriving): readonly FactRow[] {
  if (!home?.rooms) return [];
  if (home.rooms.length === 0) return [{ key: "room", label: "Room", value: "No room yet" }];
  return home.rooms.map((room, at) => ({
    key: `room-${at}`,
    label: "Room",
    value: roomWords([room]),
    detail: [room.number && room.kind, room.hotel, !room.isConfirmed && "Not confirmed yet"]
      .filter(Boolean)
      .join(". "),
  }));
}

/** Each car that meets them, with its driver's number. */
function carFacts(arriving: Arriving): readonly FactRow[] {
  const { cars, journey } = arriving;
  if (!cars) return [];
  if (cars.rides.length === 0) {
    return [{ key: "car", label: "Car", value: carFault(arriving) ?? "No car asked for" }];
  }
  return cars.rides.map(({ car, ride }) => ({
    key: `car-${ride.id}`,
    label: "Car",
    value: car.name,
    detail: [
      `There at ${ride.time}`,
      [car.driverName, car.registration].filter(Boolean).join(", "),
      cars.isAmiss && journey.arrivedAt === null && "Look at this car again",
    ]
      .filter(Boolean)
      .join(". "),
    trailing: (
      <RingButton
        name={car.driverName ?? `the driver of ${car.name}`}
        phone={car.driverPhone}
        isSign
        testID={`arrival-driver-${ride.id}`}
      />
    ),
  }));
}

function ringFacts({ home }: Arriving): readonly FactRow[] {
  if (!home?.ring) return [];
  const { name, phone } = home.ring;
  return [
    {
      ...{ key: "ring", label: "Call them", value: name, detail: phone },
      trailing: <RingButton name={name} phone={phone} testID="arrival-ring" />,
    },
  ];
}

export interface ArrivalSheetProps {
  readonly projectId: string;
  /** The household that was pressed, as it now stands; null while the sheet is closed. */
  readonly arriving: Arriving | null;
  /** Whether they may say who is here. */
  readonly canMark: boolean;
  readonly today: string;
  readonly onClose: () => void;
  /** Says that it comes at another time. */
  readonly onLate: (journeyId: string) => void;
  /** They stand at the hotel's desk. */
  readonly onCheckIn: (room: RoomOnBoard) => void;
}

interface ActionProps extends ArrivalSheetProps {
  readonly arriving: Arriving;
}

/** Takes back that they are here. */
function NotHere({ projectId, arriving: { journey }, onClose }: ActionProps) {
  const { mark, isPending } = useMarkHere(projectId, onClose);
  return (
    <Button
      variant="link"
      size="sm"
      className="self-center"
      loading={isPending}
      onPress={() => mark(journey, false)}
      testID="arrival-not-here"
    >
      They’re not here yet
    </Button>
  );
}

/** What may be said of those who are still to come: that they are here, or that it is late. */
function ToCome({ projectId, arriving: { journey }, today, onClose, onLate }: ActionProps) {
  const { mark, isPending } = useMarkHere(projectId, onClose);
  return (
    <Stack gap={2}>
      {journey.date <= today ? (
        <Button
          fullWidth
          icon="check"
          loading={isPending}
          onPress={() => mark(journey, true)}
          testID="arrival-here"
        >
          They’re here
        </Button>
      ) : null}
      {isLateNews(journey, today) ? (
        <Button
          fullWidth
          variant="secondary"
          icon="clock"
          onPress={() => onLate(journey.id)}
          testID="arrival-late"
        >
          It comes at another time
        </Button>
      ) : null}
    </Stack>
  );
}

function Actions(props: ActionProps) {
  if (!props.canMark) return null;
  return props.arriving.journey.arrivedAt === null ? <ToCome {...props} /> : <NotHere {...props} />;
}

interface ElsewhereProps {
  readonly projectId: string;
  readonly householdId: string;
}

/** The pages with more of them. */
function Elsewhere({ projectId, householdId }: ElsewhereProps) {
  const link = usePageLink();
  return (
    <Row gap={4} wrap>
      <Button
        variant="link"
        size="sm"
        {...link(householdHref(projectId, householdId))}
        testID="arrival-household"
      >
        Open the household
      </Button>
      <Button variant="link" size="sm" {...link(travelHref(projectId))} testID="arrival-travel">
        Travel and cars
      </Button>
    </Row>
  );
}

/**
 * One household that comes (TW-56, D-390): when, by what, where it sleeps, which car meets it and whom to ring, with the way
 * to say that it is here, and at the hotel's desk to check it in (D-423).
 *
 *   <ArrivalSheet {...{ projectId, arriving, canMark, today, onLate, onCheckIn }} onClose={close} />
 */
export function ArrivalSheet(props: ArrivalSheetProps) {
  const shown = useLast(props.arriving);
  const rooms = useArrivalRooms(props.projectId, shown, props.onCheckIn);
  if (!shown) return null;
  const { household, notes } = shown.journey;
  const facts = [
    ...comingFacts(shown),
    ...(rooms ?? roomFacts(shown)),
    ...carFacts(shown),
    ...ringFacts(shown),
  ];
  return (
    <Sheet
      open={props.arriving !== null}
      onClose={props.onClose}
      title={household.name}
      footer={<Actions {...props} arriving={shown} />}
      testID="arrival-sheet"
    >
      <Stack gap={3}>
        <FactRows items={facts} />
        {notes ? <Text tone="muted">{notes}</Text> : null}
        <Elsewhere projectId={props.projectId} householdId={household.id} />
      </Stack>
    </Sheet>
  );
}
