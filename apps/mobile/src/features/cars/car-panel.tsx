import { Pressable, View } from "react-native";

import { seatsNeeded, type Car } from "@ampm/core";
import { Button, Card, cn, focusRingStyles, Icon, pressableRowStyles, Row, Text } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";

import { carLine, comingOn, isAmiss, LOOK_AGAIN, rideLine, rideSummary } from "./cars.format";
import { SeatSquares } from "./seat-squares";
import type { CarRide } from "./trip-cars";

interface RideOfCarProps {
  readonly own: CarRide;
  /** Its time stands here when the car goes out more than once that day; else beside the car's name. */
  readonly showsTime: boolean;
  readonly onPress: () => void;
}

/** One time it goes out: its seats, whom it meets, and that somebody has to look at it again. */
function RideOfCar({ own, showsTime, onPress }: RideOfCarProps) {
  const { car, ride } = own;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={rideSummary(own)}
      className={cn("-mx-2 gap-2 rounded px-2 py-2", pressableRowStyles, focusRingStyles)}
      testID={`ride-${ride.id}`}
    >
      {showsTime ? (
        <Text weight="semibold" tone="primary" className="text-md tabular-nums">
          {ride.time}
        </Text>
      ) : null}
      <SeatSquares taken={seatsNeeded(comingOn(ride))} seats={car.seats} />
      <Row gap={3} align="center" justify="between">
        <Text className="min-w-0 flex-1 text-sm">{rideLine(own)}</Text>
        <Icon name="arrow-right" size="sm" tone="muted" />
      </Row>
      {isAmiss(ride) ? <StatusMark label={LOOK_AGAIN} tone="danger" /> : null}
    </Pressable>
  );
}

export interface CarPanelProps {
  readonly car: Car;
  /** The times it goes out on the day that is shown. */
  readonly rides: readonly CarRide[];
  readonly onRide: (rideId: string) => void;
  /** Opens its form; left out for whoever may only read. */
  readonly onChange: (() => void) | undefined;
}

/** Beside its name: when it goes out, or that it is free. */
function whenOf(rides: readonly CarRide[]): string {
  const [first, ...more] = rides;
  if (!first) return "Free";
  return more.length === 0 ? first.ride.time : `${rides.length} trips`;
}

/**
 * One car on one day (ATravel's "Car 2, Innova"): when it goes out, its seats as squares with those that are taken in gold,
 * and who drives it.
 *
 *   <CarPanel car={car} rides={rides} onRide={openRide} onChange={() => openCar(car)} />
 */
export function CarPanel({ car, rides, onRide, onChange }: CarPanelProps) {
  return (
    <Card padding="none" className="gap-2 px-5 py-4.5">
      <View className="flex-row items-baseline justify-between gap-3">
        <Text variant="heading" aria-level={3} className="min-w-0 shrink text-2xl lg:text-2xl">
          {car.name}
        </Text>
        <Text weight="semibold" tone="primary" className="shrink-0 text-md tabular-nums">
          {whenOf(rides)}
        </Text>
      </View>
      {rides.length === 0 ? <SeatSquares taken={0} seats={car.seats} /> : null}
      {rides.map((own) => (
        <RideOfCar
          key={own.ride.id}
          own={own}
          showsTime={rides.length > 1}
          onPress={() => onRide(own.ride.id)}
        />
      ))}
      <View className="flex-row items-center justify-between gap-3">
        <Text tone="muted" className="min-w-0 flex-1 text-sm">
          {carLine(car)}
        </Text>
        {onChange ? (
          <Button
            variant="link"
            size="sm"
            onPress={onChange}
            accessibilityLabel={`Change ${car.name}`}
            testID={`car-${car.id}`}
          >
            Change
          </Button>
        ) : null}
      </View>
    </Card>
  );
}
