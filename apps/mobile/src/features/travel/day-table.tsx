import {
  dayOfWeek,
  journeyWithCity,
  type Journey,
  type TravelDirection,
  type Trip,
  type WeddingCars,
} from "@ampm/core";
import { DataTable, Section, Stack, Text, type DataTableColumn } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { TablePanel } from "@/components/table-panel";
import {
  tripCarNames,
  tripCarStanding,
  tripCarSummary,
  tripDrivers,
} from "@/features/cars/cars.format";
import { carsOfTrip } from "@/features/cars/trip-cars";
import { peopleWords } from "@/features/guests/guests.format";

import { JourneyNews } from "./journey-news";
import type { TravelDay } from "./travel-days";
import {
  countOf,
  isAllHere,
  leftWords,
  pickupWords,
  timeWords,
  tripSummary,
  WAYS,
  whoWords,
} from "./travel.format";

/** All five together still stand beside the cars at 1280. */
type Column = DataTableColumn<Trip>;

/** Every household on a trip has the same flight and time, so its first says them. */
const ofFirst = (trip: Trip, render: (journey: Journey) => React.ReactNode): React.ReactNode => {
  const [first] = trip.journeys;
  return first ? render(first) : null;
};

const timeColumn = (direction: TravelDirection): Column => ({
  key: "time",
  header: direction === "arrival" ? "Arrives" : "Leaves",
  width: 86,
  render: (trip) =>
    ofFirst(trip, (journey) => (
      <Text
        weight={journey.time === null ? "normal" : "semibold"}
        tone={journey.time === null ? "muted" : "primary"}
        className="text-md tabular-nums"
      >
        {timeWords(journey)}
      </Text>
    )),
});

const TRIP: Column = {
  key: "trip",
  header: "On",
  width: 108,
  grow: true,
  render: (trip) =>
    ofFirst(trip, (journey) => <Text className="text-md">{journeyWithCity(journey)}</Text>),
};

const WHO: Column = {
  key: "who",
  header: "Who",
  width: 164,
  render: (trip) => {
    const left = leftWords(trip);
    return (
      <Stack gap={1}>
        <Text className="text-md">{whoWords(trip)}</Text>
        {left ? <StatusMark label={left} tone="danger" /> : null}
      </Stack>
    );
  },
};

/** The cars that meet them and who drives; while those are not read, how many asked for one. */
const carColumn = (cars: WeddingCars | undefined): Column => ({
  key: "car",
  header: "Car",
  width: 104,
  render: (trip) => {
    if (cars === undefined) return <Text className="text-md">{pickupWords(trip) ?? "—"}</Text>;
    const own = carsOfTrip(trip, cars);
    const drivers = tripDrivers(own);
    return (
      <Stack gap={0}>
        <Text className="text-md">{tripCarNames(own) ?? "—"}</Text>
        {drivers === null ? null : (
          <Text tone="muted" className="text-sm">
            {drivers}
          </Text>
        )}
      </Stack>
    );
  },
});

/** Late, or here; then whether everybody who asked for a car has one, while they are still to come. */
const standingColumn = (cars: WeddingCars | undefined): Column => ({
  key: "standing",
  header: "",
  width: 138,
  render: (trip) => (
    <Stack gap={1}>
      <JourneyNews journeys={trip.journeys} />
      {cars === undefined || isAllHere(trip.journeys) ? null : (
        <StatusMark {...tripCarStanding(carsOfTrip(trip, cars))} />
      )}
    </Stack>
  ),
});

export interface DayTableProps {
  readonly day: TravelDay;
  readonly direction: TravelDirection;
  /** The wedding's cars; undefined until they are read, and for whoever may not. */
  readonly cars: WeddingCars | undefined;
  readonly onOpen: (journeyId: string) => void;
}

/**
 * What lands on one day, or leaves on it, in the order of the clock (ATravel, D-386): a line for each flight, train and
 * drive with who is on it, which car meets them and whether all of that is settled. A press opens it. Nothing for a day on
 * which nobody goes that way.
 *
 *   <DayTable day={day} direction="arrival" cars={cars} onOpen={openTrip} />
 */
export function DayTable({ day, direction, cars, onOpen }: DayTableProps) {
  const trips = day.trips[direction];
  if (trips.length === 0) return null;
  return (
    <Section
      title={`${WAYS[direction].day} ${dayOfWeek(day.date)}`}
      trailing={
        <Text tone="muted" className="text-md">
          {peopleWords(countOf(trips.flatMap(({ journeys }) => journeys)))}
        </Text>
      }
      testID={`travel-${direction}`}
    >
      <TablePanel>
        <DataTable
          columns={[timeColumn(direction), TRIP, WHO, carColumn(cars), standingColumn(cars)]}
          rows={trips}
          keyExtractor={({ key }) => key}
          onRowPress={({ journeys: [first] }) => first && onOpen(first.id)}
          rowAccessibilityLabel={(trip) =>
            tripSummary(trip, cars && tripCarSummary(carsOfTrip(trip, cars)))
          }
          testID={`travel-${direction}-table`}
        />
      </TablePanel>
    </Section>
  );
}
