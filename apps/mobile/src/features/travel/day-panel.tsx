import {
  cityWords,
  dayOfWeek,
  journeyName,
  type Journey,
  type TravelDirection,
  type Trip,
  type WeddingCars,
} from "@ampm/core";
import { DataTable, Stack, StatusChip, Text, type DataTableColumn } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { CarCell } from "@/features/cars/car-cell";
import { tripCarSummary } from "@/features/cars/cars.format";
import { carsOfTrip } from "@/features/cars/trip-cars";
import { peopleWords } from "@/features/guests/guests.format";

import { JourneyNews } from "./journey-news";
import type { TravelDay } from "./travel-days";
import {
  countOf,
  leftWords,
  pickupWords,
  timeWords,
  tripSummary,
  WAYS,
  whoWords,
} from "./travel.format";

type Column = DataTableColumn<Trip>;

/** Every household on a trip has the same flight and time, so its first says them. */
const ofFirst = (trip: Trip, render: (journey: Journey) => React.ReactNode): React.ReactNode => {
  const [first] = trip.journeys;
  return first ? render(first) : null;
};

const timeColumn = (direction: TravelDirection): Column => ({
  key: "time",
  header: direction === "arrival" ? "Arrives" : "Leaves",
  width: 104,
  render: (trip) =>
    ofFirst(trip, (journey) =>
      journey.time === null ? (
        <Text tone="muted">{timeWords(journey)}</Text>
      ) : (
        <Text variant="heading" accessibilityRole="text" className="text-xl">
          {journey.time}
        </Text>
      ),
    ),
});

const TRIP: Column = {
  key: "trip",
  header: "Flight or train",
  width: 168,
  grow: true,
  render: (trip) =>
    ofFirst(trip, (journey) => {
      const city = cityWords(journey);
      return (
        <Stack gap={0}>
          <Text weight="extrabold">{journeyName(journey)}</Text>
          {city ? (
            <Text tone="muted" className="text-md">
              {city}
            </Text>
          ) : null}
          <JourneyNews journeys={trip.journeys} className="mt-1" />
        </Stack>
      );
    }),
};

const WHO: Column = {
  key: "who",
  header: "Guests",
  width: 220,
  render: (trip) => {
    const left = leftWords(trip);
    return (
      <Stack gap={1}>
        <Text>{whoWords(trip)}</Text>
        {left ? <StatusChip label={left} tone="danger" size="sm" /> : null}
      </Stack>
    );
  },
};

/** The cars that meet them; while those are not read, how many asked for one. */
const carColumn = ({ cars, onGive }: Pick<DayPanelProps, "cars" | "onGive">): Column => ({
  key: "car",
  header: "Car",
  width: 290,
  holdsControl: (trip) =>
    cars !== undefined && onGive !== undefined && carsOfTrip(trip, cars).waiting > 0,
  render: (trip) =>
    ofFirst(trip, (journey) =>
      cars === undefined ? (
        <Text>{pickupWords(trip) ?? "—"}</Text>
      ) : (
        <CarCell
          cars={carsOfTrip(trip, cars)}
          onGive={onGive && (() => onGive(trip))}
          trip={journeyName(journey)}
          testID={`trip-car-${journey.id}`}
        />
      ),
    ),
});

export interface DayPanelProps {
  readonly day: TravelDay;
  readonly direction: TravelDirection;
  /** The wedding's cars; undefined until they are read, and for whoever may not. */
  readonly cars: WeddingCars | undefined;
  readonly onOpen: (journeyId: string) => void;
  /** Sends a car for those of a trip who have none; left out for whoever may only read. */
  readonly onGive: ((trip: Trip) => void) | undefined;
}

/**
 * What lands on one day, or leaves on it, in the order of the clock (Admin-Travel, D-386): a line for each flight, train
 * and drive with who is on it and which car meets them. Nothing for a day on which nobody goes that way.
 *
 *   <DayPanel day={day} direction="arrival" cars={cars} onOpen={openTrip} onGive={giveCar} />
 */
export function DayPanel({ day, direction, cars, onOpen, onGive }: DayPanelProps) {
  const trips = day.trips[direction];
  if (trips.length === 0) return null;
  return (
    <Panel
      title={`${WAYS[direction].day} ${dayOfWeek(day.date)}`}
      trailing={
        <Text tone="muted" weight="semibold">
          {peopleWords(countOf(trips.flatMap(({ journeys }) => journeys)))}
        </Text>
      }
      testID={`travel-${direction}`}
    >
      <DataTable
        columns={[timeColumn(direction), TRIP, WHO, carColumn({ cars, onGive })]}
        rows={trips}
        keyExtractor={({ key }) => key}
        onRowPress={({ journeys: [first] }) => first && onOpen(first.id)}
        rowAccessibilityLabel={(trip) =>
          tripSummary(trip, cars && tripCarSummary(carsOfTrip(trip, cars)))
        }
        testID={`travel-${direction}-table`}
      />
    </Panel>
  );
}
