import { dayOfWeek, type Car, type WeddingCars } from "@ampm/core";
import { Button, Section, Text } from "@ampm/ui";
import { View } from "react-native";

import { CarPanel } from "./car-panel";
import { carRides } from "./trip-cars";
import type { CarPermissions } from "./use-car-permissions";

export interface CarsPartProps {
  readonly cars: WeddingCars;
  /** The day that is shown; none while nobody travels yet. */
  readonly date: string | undefined;
  readonly rights: CarPermissions;
  readonly onRide: (rideId: string) => void;
  /** Opens the form of one, or of a new one. */
  readonly onCar: (car: Car | null) => void;
}

/**
 * The wedding's cars over one day (ATravel, D-389): when each goes out and how full it is, with the way to write another
 * one down.
 *
 *   <CarsPart cars={cars} date="2027-02-12" rights={rights} onRide={openRide} onCar={openCar} />
 */
export function CarsPart({ cars, date, rights, onRide, onCar }: CarsPartProps) {
  const rides = carRides(cars).filter(({ ride }) => ride.date === date);
  return (
    <Section
      title="Cars"
      lead={date === undefined ? undefined : dayOfWeek(date)}
      trailing={
        rights.canAdd ? (
          <Button variant="link" size="sm" onPress={() => onCar(null)} testID="cars-add">
            Add a car
          </Button>
        ) : undefined
      }
      testID="cars"
    >
      {cars.cars.length === 0 ? (
        <Text className="text-md">
          {rights.canAdd
            ? "No cars yet. Add each car and its driver, then give it to the guests it meets."
            : "No cars yet. The hospitality team writes them down."}
        </Text>
      ) : (
        <View role="list" className="gap-3">
          {cars.cars.map((car) => (
            <View key={car.id} role="listitem">
              <CarPanel
                car={car}
                rides={rides.filter((own) => own.car.id === car.id)}
                onRide={onRide}
                onChange={rights.canChange ? () => onCar(car) : undefined}
              />
            </View>
          ))}
        </View>
      )}
    </Section>
  );
}
