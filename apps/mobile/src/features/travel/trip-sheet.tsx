import { dayOfWeek, indiaDay, journeyName, lateWords, type Journey, type Trip } from "@ampm/core";
import { Button, Row, Sheet, Stack, Text } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { RowList } from "@/components/row-list";
import { householdHref } from "@/features/guests/guests.format";
import { StandingChip } from "@/features/rooming/standing-chip";
import { useLast } from "@/features/weddings/use-last";
import { usePageLink } from "@/navigation/use-page-link";

import { fieldWords } from "./journey-form";
import { JourneyNews } from "./journey-news";
import { stillOn } from "./late-form";
import { expectedWords, isLateNews, timeWords, WAYS } from "./travel.format";

interface HomeOnTripProps {
  readonly projectId: string;
  readonly journey: Journey;
  /** Left out for whoever may only read. */
  readonly onChange: ((journey: Journey) => void) | undefined;
}

/** Whether they want a car, and what the team wrote down. */
function Noted({
  journey: { needsPickup, notes, direction, mode },
}: Pick<HomeOnTripProps, "journey">) {
  return (
    <>
      {needsPickup ? (
        <Text weight="semibold" className="text-md">
          {fieldWords(direction, mode).needsPickup}
        </Text>
      ) : null}
      {notes ? <Text className="text-md">{notes}</Text> : null}
    </>
  );
}

/** One household on it: who of it, whether they want a car, and what the team noted. */
function HomeOnTrip({ projectId, journey, onChange }: HomeOnTripProps) {
  const link = usePageLink();
  const { household, people } = journey;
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
        {onChange && journey.arrivedAt === null ? (
          <Button
            variant="link"
            size="sm"
            onPress={() => onChange(journey)}
            accessibilityLabel={`Change how ${household.name} travels`}
            testID={`trip-change-${household.id}`}
          >
            Change
          </Button>
        ) : null}
      </Row>
      {people.map((person) => (
        <Row key={person.guestId} gap={2} align="center" wrap>
          <Text className="text-md">{person.name}</Text>
          <StandingChip person={person} />
        </Row>
      ))}
      {journey.arrivedAt === null ? null : <JourneyNews journeys={[journey]} />}
      <Noted journey={journey} />
    </Stack>
  );
}

const fact = (key: string, label: string, value: string | null): readonly FactRow[] =>
  value === null ? [] : [{ key, label, value }];

/** When and where, with the words its own way of travelling has for them. */
function factsOf(journey: Journey): readonly FactRow[] {
  const { direction, mode, date, time, from, to, lateBy } = journey;
  const words = fieldWords(direction, mode);
  const [city, station] = direction === "arrival" ? [from, to] : [to, from];
  return [
    ...fact("day", words.date, dayOfWeek(date)),
    ...fact("time", words.time, timeWords({ time })),
    ...(lateBy === null
      ? []
      : [
          {
            ...{ key: "expected", label: "Expected", value: expectedWords(journey) },
            detail: lateWords(lateBy),
          },
        ]),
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
  /** Says that it is late, on its day; left out for whoever may only read. */
  readonly onLate?: ((journey: Journey) => void) | undefined;
}

/** A car for those on it, and that it is late while that is news. */
function Actions({
  trip,
  onGive,
  onLate,
}: Pick<TripSheetProps, "onGive" | "onLate"> & { readonly trip: Trip }) {
  const late = stillOn(trip).find((journey) => isLateNews(journey, indiaDay(new Date())));
  if (!onGive && !(onLate && late)) return null;
  return (
    <Stack gap={2}>
      {onGive ? (
        <Button fullWidth onPress={() => onGive(trip)} testID="trip-give">
          Give them a car
        </Button>
      ) : null}
      {onLate && late ? (
        <Button fullWidth variant="secondary" onPress={() => onLate(late)} testID="trip-late">
          It comes at another time
        </Button>
      ) : null}
    </Stack>
  );
}

/**
 * One flight, train or drive with every household on it, and the cars that meet them (TW-56, D-386).
 *
 *   <TripSheet projectId={projectId} trip={trip} onClose={close} onChange={change} />
 */
export function TripSheet(props: TripSheetProps) {
  const { projectId, trip, onClose, onChange, car, onGive, onLate } = props;
  const shown = useLast(trip);
  // Those who are here say nothing of how late it is any more.
  const first = stillOn(shown)[0] ?? shown?.journeys[0];
  if (!shown || !first) return null;
  return (
    <Sheet
      open={trip !== null}
      onClose={onClose}
      title={first.mode === "road" ? `${WAYS[first.direction].tab} by road` : journeyName(first)}
      footer={<Actions trip={shown} {...{ onGive, onLate }} />}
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
