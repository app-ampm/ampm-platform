import { dayOfWeek, journeyName, type Journey, type Trip } from "@ampm/core";
import { Button, Row, Sheet, Stack, Text } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { RowList } from "@/components/row-list";
import { householdHref } from "@/features/guests/guests.format";
import { StandingChip } from "@/features/rooming/standing-chip";
import { useLast } from "@/features/weddings/use-last";
import { usePageLink } from "@/navigation/use-page-link";

import { fieldWords } from "./journey-form";
import { timeWords, WAYS } from "./travel.format";

interface HomeOnTripProps {
  readonly projectId: string;
  readonly journey: Journey;
  /** Left out for whoever may only read. */
  readonly onChange: ((journey: Journey) => void) | undefined;
}

/** One household on it: who of it, whether they want a car, and what the team noted. */
function HomeOnTrip({ projectId, journey, onChange }: HomeOnTripProps) {
  const link = usePageLink();
  const { household, people, needsPickup, notes, direction, mode } = journey;
  return (
    <Stack gap={1} className="py-3" testID={`trip-home-${household.id}`}>
      <Row gap={3} align="center" justify="between">
        <Button
          variant="link"
          {...link(householdHref(projectId, household.id))}
          testID={`trip-household-${household.id}`}
        >
          {household.name}
        </Button>
        {onChange ? (
          <Button
            variant="secondary"
            size="sm"
            icon="edit"
            onPress={() => onChange(journey)}
            accessibilityLabel={`Change how ${household.name} travels`}
            testID={`trip-change-${household.id}`}
          />
        ) : null}
      </Row>
      {people.map((person) => (
        <Row key={person.guestId} gap={2} align="center" wrap>
          <Text>{person.name}</Text>
          <StandingChip person={person} />
        </Row>
      ))}
      {needsPickup ? <Text weight="bold">{fieldWords(direction, mode).needsPickup}</Text> : null}
      {notes ? <Text tone="muted">{notes}</Text> : null}
    </Stack>
  );
}

const fact = (key: string, label: string, value: string | null): readonly FactRow[] =>
  value === null ? [] : [{ key, label, value }];

/** When and where, with the words its own way of travelling has for them. */
function factsOf({ direction, mode, date, time, from, to }: Journey): readonly FactRow[] {
  const words = fieldWords(direction, mode);
  const [city, station] = direction === "arrival" ? [from, to] : [to, from];
  return [
    ...fact("day", words.date, dayOfWeek(date)),
    ...fact("time", words.time, timeWords({ time })),
    ...fact("city", words.city, city),
    ...fact("station", words.station, station),
  ];
}

export interface TripSheetProps {
  readonly projectId: string;
  /** The flight, train or drive that was pressed; null while the sheet is closed. */
  readonly trip: Trip | null;
  readonly onClose: () => void;
  readonly onChange: ((journey: Journey) => void) | undefined;
  /** Its cars in one line, where those are read: "Van 3, Suresh". */
  readonly car?: string | null | undefined;
  /** Sends a car for them; left out for whoever may only read. */
  readonly onGive?: ((trip: Trip) => void) | undefined;
}

/**
 * One flight, train or drive with every household on it, and the cars that meet them (TW-56, D-386).
 *
 *   <TripSheet projectId={projectId} trip={trip} onClose={close} onChange={change} />
 */
export function TripSheet(props: TripSheetProps) {
  const { projectId, trip, onClose, onChange, car, onGive } = props;
  const shown = useLast(trip);
  const [first] = shown?.journeys ?? [];
  if (!shown || !first) return null;
  return (
    <Sheet
      open={trip !== null}
      onClose={onClose}
      title={first.mode === "road" ? `${WAYS[first.direction].tab} by road` : journeyName(first)}
      footer={
        onGive ? (
          <Button
            fullWidth
            variant="secondary"
            icon="car"
            onPress={() => onGive(shown)}
            testID="trip-give"
          >
            Give them a car
          </Button>
        ) : undefined
      }
      testID="trip-sheet"
    >
      <Stack gap={3}>
        <FactRows items={[...factsOf(first), ...fact("car", "Car", car ?? null)]} />
        <RowList>
          {shown.journeys.map((journey) => (
            <HomeOnTrip key={journey.id} {...{ projectId, journey, onChange }} />
          ))}
        </RowList>
      </Stack>
    </Sheet>
  );
}
