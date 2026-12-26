import type { Car, WeddingCars } from "@ampm/core";
import { Button, Text, useLayoutAt } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { CarList } from "./car-list";
import { CarTimeline } from "./car-timeline";
import { carsTitle } from "./cars.format";
import { carRides } from "./trip-cars";
import type { CarPermissions } from "./use-car-permissions";

export interface CarsPanelProps {
  readonly cars: WeddingCars;
  /** The day that is shown; none while nobody travels yet. */
  readonly date: string | undefined;
  readonly rights: CarPermissions;
  readonly onRide: (rideId: string) => void;
  /** Opens the form of one, or of a new one. */
  readonly onCar: (car: Car | null) => void;
}

/**
 * The wedding's cars over one day (Admin-Travel, D-389): when each goes out and for how many, with the way to write another
 * one down.
 *
 *   <CarsPanel cars={cars} date="2027-02-12" rights={rights} onRide={openRide} onCar={openCar} />
 */
export function CarsPanel({ cars, date, rights, onRide, onCar }: CarsPanelProps) {
  const isWide = useLayoutAt("md");
  const Day = isWide ? CarTimeline : CarList;
  const rides = carRides(cars).filter(({ ride }) => ride.date === date);
  return (
    <Panel
      title={carsTitle(date)}
      trailing={
        rights.canAdd ? (
          <Button
            variant="secondary"
            size="sm"
            icon="plus"
            onPress={() => onCar(null)}
            testID="cars-add"
          >
            Add a car
          </Button>
        ) : undefined
      }
      testID="cars"
    >
      {cars.cars.length === 0 ? (
        <Text tone="muted">
          {rights.canAdd
            ? "No cars yet. Add each car and its driver, then give it to the guests it meets."
            : "No cars yet. The hospitality team writes them down."}
        </Text>
      ) : (
        <Day
          cars={cars.cars}
          rides={rides}
          onRide={onRide}
          onCar={rights.canChange ? onCar : undefined}
        />
      )}
    </Panel>
  );
}
