import type { WeddingCars } from "@ampm/core";
import { EmptyState, Text } from "@ampm/ui";

import { DayTable } from "./day-table";
import type { TravelDay } from "./travel-days";

export interface TravelDaysPartProps {
  readonly day: TravelDay | undefined;
  readonly cars: WeddingCars | undefined;
  readonly onOpen: (journeyId: string) => void;
}

/**
 * What lands and what leaves on the day that is shown (ATravel, D-386).
 *
 *   <TravelDaysPart {...{ day, cars }} onOpen={openTrip} />
 */
export function TravelDaysPart({ day, cars, onOpen }: TravelDaysPartProps) {
  if (!day) {
    return (
      <EmptyState
        icon="plane"
        title="Nobody has said how they come yet"
        description="Each flight, train and drive shows here on its day, once somebody writes it down."
        testID="travel-none"
      />
    );
  }
  const { arrival, departure } = day.trips;
  if (arrival.length + departure.length === 0) {
    return <Text className="text-md">Nobody arrives or leaves this day. Only a car goes out.</Text>;
  }
  return (
    <>
      <DayTable {...{ day, cars, onOpen }} direction="arrival" />
      <DayTable {...{ day, cars, onOpen }} direction="departure" />
    </>
  );
}
