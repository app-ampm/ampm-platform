import type { TravelDirection } from "@ampm/core";

import type { FactRow } from "@/components/fact-rows";
import { RingButton } from "@/components/ring-button";

import { CAR_WAYS, tripCarFault } from "./cars.format";
import type { TripCars } from "./trip-cars";

export interface CarFactsOf {
  /** Null for a reader who may not see the cars. */
  readonly cars: TripCars | null;
  readonly direction: TravelDirection;
  /** They are here, or gone: nobody looks after their car any more. */
  readonly isOver: boolean;
}

/**
 * The cars of one household one way, each with its driver's number; that they have none while they asked for one, or that
 * none was asked for.
 *
 *   <FactRows items={carFacts({ cars, direction: "arrival", isOver: false })} />
 */
export function carFacts({ cars, direction, isOver }: CarFactsOf): readonly FactRow[] {
  if (!cars) return [];
  if (cars.rides.length === 0) {
    const fault = isOver ? null : tripCarFault(cars);
    return [{ key: "car", label: "Car", value: fault ?? "No car asked for" }];
  }
  return cars.rides.map(({ car, ride }) => ({
    key: `car-${ride.id}`,
    label: "Car",
    value: car.name,
    detail: [
      `${CAR_WAYS[direction].there} ${ride.time}`,
      [car.driverName, car.registration].filter(Boolean).join(", "),
      cars.isAmiss && !isOver && "Look at this car again",
    ]
      .filter(Boolean)
      .join(". "),
    trailing: (
      <RingButton
        name={car.driverName ?? `the driver of ${car.name}`}
        phone={car.driverPhone}
        isSign
        testID={`${direction}-driver-${ride.id}`}
      />
    ),
  }));
}
