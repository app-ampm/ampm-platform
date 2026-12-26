import type { Car } from "@ampm/core";
import { Button, ListItem, Row, Stack, StatusChip, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";

import { carLine, isAmiss, LOOK_AGAIN, outWords, rideSummary, rideWhom } from "./cars.format";
import type { CarTimelineProps } from "./car-timeline";
import type { CarRide } from "./trip-cars";

function RideRow({ own, onPress }: { readonly own: CarRide; readonly onPress: () => void }) {
  const { ride } = own;
  return (
    <ListItem
      title={outWords(ride)}
      subtitle={rideWhom(ride)}
      trailing={
        isAmiss(ride) ? <StatusChip label={LOOK_AGAIN} tone="danger" size="sm" /> : undefined
      }
      showChevron
      onPress={onPress}
      accessibilityLabel={rideSummary(own)}
      testID={`ride-${ride.id}`}
    />
  );
}

interface OneCarProps extends Pick<CarTimelineProps, "onRide" | "onCar"> {
  readonly car: Car;
  readonly rides: readonly CarRide[];
}

/** A car and when it goes out that day. */
function OneCar({ car, rides, onRide, onCar }: OneCarProps) {
  return (
    <Stack gap={1} className="py-3">
      <Row gap={3} align="center" justify="between">
        <Stack gap={0} className="min-w-0 flex-1">
          <Text weight="extrabold">{car.name}</Text>
          <Text tone="muted" className="text-md">
            {carLine(car)}
          </Text>
        </Stack>
        {onCar ? (
          <Button
            variant="secondary"
            size="sm"
            icon="edit"
            onPress={() => onCar(car)}
            accessibilityLabel={`Change ${car.name}`}
            testID={`car-${car.id}`}
          />
        ) : null}
      </Row>
      {rides.map((own) => (
        <RideRow key={own.ride.id} own={own} onPress={() => onRide(own.ride.id)} />
      ))}
      {rides.length === 0 ? <Text tone="muted">Free all day</Text> : null}
    </Stack>
  );
}

/**
 * A day of the cars on a phone, where a day's hours have no room: each car with its rides under it.
 *
 *   <CarList cars={cars} rides={rides} onRide={openRide} onCar={openCar} />
 */
export function CarList({ cars, rides, onRide, onCar }: CarTimelineProps) {
  return (
    <RowList>
      {cars.map((car) => (
        <OneCar
          key={car.id}
          {...{ car, onRide, onCar }}
          rides={rides.filter((own) => own.car.id === car.id)}
        />
      ))}
    </RowList>
  );
}
