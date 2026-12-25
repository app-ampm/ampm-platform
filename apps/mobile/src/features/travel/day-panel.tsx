import { dayOfWeek, type Journey, type TravelDirection, type Trip } from "@ampm/core";
import { DataTable, Stack, StatusChip, Text, type DataTableColumn } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { peopleWords } from "@/features/guests/guests.format";

import type { TravelDay } from "./travel-days";
import {
  cityWords,
  countOf,
  journeyName,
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
        </Stack>
      );
    }),
};

const WHO: Column = {
  key: "who",
  header: "Guests",
  width: 190,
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

const PICKUP: Column = {
  key: "pickup",
  header: "Pickup",
  width: 84,
  render: (trip) => <Text>{pickupWords(trip) ?? "—"}</Text>,
};

const COLUMNS: Readonly<Record<TravelDirection, readonly Column[]>> = {
  arrival: [timeColumn("arrival"), TRIP, WHO, PICKUP],
  departure: [timeColumn("departure"), TRIP, WHO, PICKUP],
};

export interface DayPanelProps {
  readonly day: TravelDay;
  readonly direction: TravelDirection;
  readonly onOpen: (journeyId: string) => void;
}

/**
 * What lands on one day, or leaves on it, in the order of the clock (Admin-Travel, D-386): a line for each flight, train
 * and drive with who is on it. Nothing for a day on which nobody goes that way.
 *
 *   <DayPanel day={day} direction="arrival" onOpen={openTrip} />
 */
export function DayPanel({ day, direction, onOpen }: DayPanelProps) {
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
        columns={COLUMNS[direction]}
        rows={trips}
        keyExtractor={({ key }) => key}
        onRowPress={({ journeys: [first] }) => first && onOpen(first.id)}
        rowAccessibilityLabel={tripSummary}
        testID={`travel-${direction}-table`}
      />
    </Panel>
  );
}
