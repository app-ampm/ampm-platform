import { Button, Row, Stack, StatusChip, Text } from "@ampm/ui";

import { tripCarFault, tripCarNames, tripDrivers } from "./cars.format";
import type { TripCars } from "./trip-cars";

export interface CarCellProps {
  readonly cars: TripCars;
  /** Sends a car for those who have none; left out for whoever may only read. */
  readonly onGive: (() => void) | undefined;
  /** Whose flight it is, for a screen reader: "6E 2131". */
  readonly trip: string;
  readonly testID: string;
}

/**
 * Which cars meet a flight, or that somebody on it still needs one (Admin-Travel, D-389).
 *
 *   <CarCell cars={carsOfTrip(trip, cars)} onGive={giveCar} trip="6E 2131" testID="trip-car-1" />
 */
export function CarCell({ cars, onGive, trip, testID }: CarCellProps) {
  const names = tripCarNames(cars);
  const drivers = tripDrivers(cars);
  const fault = tripCarFault(cars);
  if (names === null && fault === null) return <Text tone="muted">No car asked for</Text>;
  return (
    <Stack gap={1} testID={testID}>
      {names === null ? null : <Text weight="extrabold">{names}</Text>}
      {drivers === null ? null : (
        <Text tone="muted" className="text-md">
          {drivers}
        </Text>
      )}
      <Row gap={2} align="center" wrap>
        {fault === null ? null : (
          <StatusChip
            label={fault}
            tone="danger"
            size="sm"
            icon={cars.isAmiss ? undefined : "car"}
            className="self-center"
          />
        )}
        {cars.waiting > 0 && onGive ? (
          <Button
            variant="secondary"
            size="sm"
            onPress={onGive}
            accessibilityLabel={`Give ${trip} a car`}
            testID={`${testID}-give`}
          >
            Give a car
          </Button>
        ) : null}
      </Row>
    </Stack>
  );
}
