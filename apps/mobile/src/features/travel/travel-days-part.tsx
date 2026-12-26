import type { Trip, WeddingCars } from "@ampm/core";
import { EmptyState, Stack } from "@ampm/ui";

import { DayPanel } from "./day-panel";
import { DayPick } from "./day-pick";
import type { TravelDay } from "./travel-days";

export interface TravelDaysPartProps {
  readonly days: readonly TravelDay[];
  readonly day: TravelDay | undefined;
  readonly cars: WeddingCars | undefined;
  readonly onDay: (date: string) => void;
  readonly onOpen: (journeyId: string) => void;
  readonly onGive: ((trip: Trip) => void) | undefined;
}

/**
 * One day of a wedding's travel at a time, chosen over it (Admin-Travel, D-386).
 *
 *   <TravelDaysPart {...{ days, day, cars }} onDay={setDay} onOpen={openTrip} onGive={giveCar} />
 */
export function TravelDaysPart(props: TravelDaysPartProps) {
  const { days, day, cars, onDay, onOpen, onGive } = props;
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
  const shared = { day, cars, onOpen, onGive };
  return (
    <Stack gap={4.5}>
      <DayPick {...{ days, onDay }} date={day.date} testID="travel-days" />
      <DayPanel {...shared} direction="arrival" />
      <DayPanel {...shared} direction="departure" />
    </Stack>
  );
}
