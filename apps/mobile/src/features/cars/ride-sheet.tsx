import { backAt, dayOfWeek, type Rider } from "@ampm/core";
import { Button, Row, Sheet, Stack, StatusChip, Text } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { RowList } from "@/components/row-list";
import { RingButton } from "@/features/guest-calls/ring-button";
import { StandingChip } from "@/features/rooming/standing-chip";
import { useLast } from "@/features/weddings/use-last";

import { CAR_WAYS, changeWords, comingOn, isAmiss, rideTitle, takenWords } from "./cars.format";
import type { CarRide } from "./trip-cars";

function factsOf({ car, ride }: CarRide): readonly FactRow[] {
  const back = backAt(ride);
  const name = car.driverName ?? "the driver";
  return [
    {
      key: "driver",
      label: "Driver",
      value: car.driverName,
      detail: car.registration ?? undefined,
      trailing: <RingButton name={name} phone={car.driverPhone} testID="ride-ring" />,
    },
    { key: "day", label: "Day", value: dayOfWeek(ride.date) },
    { key: "time", label: CAR_WAYS[ride.direction].there, value: ride.time },
    {
      key: "back",
      label: "Back by",
      value: back.date === ride.date ? back.time : `${back.time} the next day`,
    },
    { key: "seats", label: "Seats", value: `${takenWords(comingOn(ride), car)} taken` },
  ];
}

/** Those in it by household, in the order they come. */
function homesOf(people: readonly Rider[]): readonly (readonly [string, readonly Rider[]])[] {
  const homes = new Map<string, Rider[]>();
  for (const person of people) {
    const { id } = person.household;
    homes.set(id, [...(homes.get(id) ?? []), person]);
  }
  return [...homes];
}

function Home({ people }: { readonly people: readonly Rider[] }) {
  return (
    <Stack gap={1} className="py-3">
      <Text weight="extrabold">{people[0]?.household.name}</Text>
      {people.map((person) => {
        const change = changeWords(person);
        return (
          <Row key={person.guestId} gap={2} align="center" wrap>
            <Text>{person.name}</Text>
            <StandingChip person={person} />
            {change ? (
              <StatusChip label={change} tone="danger" size="sm" className="self-center" />
            ) : null}
          </Row>
        );
      })}
    </Stack>
  );
}

export interface RideSheetProps {
  /** The ride that was pressed, as it now stands; null while the sheet is closed. */
  readonly own: CarRide | null;
  readonly onClose: () => void;
  /** Left out for whoever may only read. */
  readonly onChange: ((own: CarRide) => void) | undefined;
  readonly onCallOff: ((own: CarRide) => void) | undefined;
}

function Actions({
  own,
  onChange,
  onCallOff,
}: Pick<RideSheetProps, "onChange" | "onCallOff"> & { readonly own: CarRide }) {
  if (!onChange && !onCallOff) return undefined;
  return (
    <Stack gap={2}>
      {onChange ? (
        <Button fullWidth onPress={() => onChange(own)} testID="ride-change">
          Change it
        </Button>
      ) : null}
      {onCallOff ? (
        <Button
          variant="link"
          size="sm"
          className="self-center"
          onPress={() => onCallOff(own)}
          testID="ride-call-off"
        >
          Call it off
        </Button>
      ) : null}
    </Stack>
  );
}

/**
 * One time a car goes out (TW-56, D-389): its driver, when it is there and back, and who is in it, with whatever changed
 * since it was planned.
 *
 *   <RideSheet own={ride} onClose={close} onChange={change} onCallOff={callOff} />
 */
export function RideSheet({ own, onClose, onChange, onCallOff }: RideSheetProps) {
  const shown = useLast(own);
  if (!shown) return null;
  const { ride } = shown;
  return (
    <Sheet
      open={own !== null}
      onClose={onClose}
      title={rideTitle(shown)}
      footer={<Actions own={shown} {...{ onChange, onCallOff }} />}
      testID="ride-sheet"
    >
      <Stack gap={3}>
        {isAmiss(ride) ? (
          <Text testID="ride-look-again">
            Something changed since this car was planned. Look at it again, then save it.
          </Text>
        ) : null}
        <FactRows items={factsOf(shown)} />
        <RowList>
          {homesOf(ride.people).map(([id, people]) => (
            <Home key={id} people={people} />
          ))}
        </RowList>
        {ride.notes ? <Text tone="muted">{ride.notes}</Text> : null}
      </Stack>
    </Sheet>
  );
}
