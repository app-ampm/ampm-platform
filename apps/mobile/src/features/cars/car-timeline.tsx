import { Pressable, View } from "react-native";

import type { Car } from "@ampm/core";
import { cn, focusRingStyles, Icon, pressableRowStyles, Stack, Text } from "@ampm/ui";

import { peopleWords } from "@/features/guests/guests.format";

import { comingOn, isAmiss, rideSummary } from "./cars.format";
import { dayHours, placeOf, tickWords, type DayHours } from "./day-hours";
import type { CarRide } from "./trip-cars";

/** Narrower than this share of the day, a bar has room for a figure and not for "9 people". */
const ROOM_FOR_WORDS = 14;

interface RideBarProps {
  readonly own: CarRide;
  readonly hours: DayHours;
  readonly onPress: () => void;
}

/** One ride, as long as the car is away. */
function RideBar({ own, hours, onPress }: RideBarProps) {
  const { left, width } = placeOf(own.ride, hours);
  const count = comingOn(own.ride).length;
  const isFlagged = isAmiss(own.ride);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={rideSummary(own)}
      className={cn(
        "absolute inset-y-0 min-w-11 flex-row items-center justify-center gap-1.5 rounded-md px-1.5",
        isFlagged ? "bg-brand" : "bg-highlight-deep",
        focusRingStyles,
      )}
      // Where it starts and how long it lasts are the numbers themselves.
      style={{ left: `${left}%`, width: `${width}%` }}
      testID={`ride-${own.ride.id}`}
    >
      {isFlagged ? (
        <Icon name="alert-triangle" size="sm" tone="inherit" className="text-brand-ink" />
      ) : null}
      <Text
        tone="inherit"
        weight="bold"
        numberOfLines={1}
        className={cn("text-md", isFlagged ? "text-brand-ink" : "text-highlight-deep-ink")}
      >
        {width < ROOM_FOR_WORDS ? String(count) : peopleWords(count)}
      </Text>
    </Pressable>
  );
}

interface CarNameProps {
  readonly car: Car;
  /** Opens the car; left out for whoever may only read. */
  readonly onPress: (() => void) | undefined;
}

/** What it is called and who drives it: one thing to press, as tall as its line of the day. */
function CarName({ car, onPress }: CarNameProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={
        onPress ? `Change ${car.name}` : [car.name, car.driverName].filter(Boolean).join(", ")
      }
      className={cn(
        "min-h-touch w-32 shrink-0 justify-center rounded-md px-2",
        onPress && pressableRowStyles,
        focusRingStyles,
      )}
      testID={`car-${car.id}`}
    >
      <Text weight="extrabold" numberOfLines={1}>
        {car.name}
      </Text>
      {car.driverName ? (
        <Text tone="muted" numberOfLines={1} className="text-sm lg:text-sm">
          {car.driverName}
        </Text>
      ) : null}
    </Pressable>
  );
}

/** The hours under the bars, each where it falls. */
function Hours({ hours }: { readonly hours: DayHours }) {
  return (
    <View className="flex-row gap-3.5" aria-hidden importantForAccessibility="no-hide-descendants">
      <View className="w-32 shrink-0" />
      <View className="flex-1 flex-row justify-between">
        {hours.ticks.map((tick) => (
          <Text key={tick} tone="muted" className="text-md tabular-nums">
            {tickWords(tick)}
          </Text>
        ))}
      </View>
    </View>
  );
}

export interface CarTimelineProps {
  readonly cars: readonly Car[];
  /** The rides of one day. */
  readonly rides: readonly CarRide[];
  readonly onRide: (rideId: string) => void;
  readonly onCar: ((car: Car) => void) | undefined;
}

/**
 * A day of the cars at a desk (Admin-Travel, D-389): a line for each car, with a bar for each time it goes out, as long as it
 * is away. The hours stand under them.
 *
 *   <CarTimeline cars={cars} rides={rides} onRide={openRide} onCar={openCar} />
 */
export function CarTimeline({ cars, rides, onRide, onCar }: CarTimelineProps) {
  const hours = dayHours(rides.map(({ ride }) => ride));
  return (
    <Stack gap={2.5} testID="cars-timeline">
      <View role="list" className="gap-2.5">
        {cars.map((car) => (
          <View key={car.id} role="listitem" className="min-h-11 flex-row gap-3.5">
            <CarName car={car} onPress={onCar && (() => onCar(car))} />
            <View className="flex-1 rounded-md bg-surface-inset">
              {rides
                .filter((own) => own.car.id === car.id)
                .map((own) => (
                  <RideBar
                    key={own.ride.id}
                    {...{ own, hours }}
                    onPress={() => onRide(own.ride.id)}
                  />
                ))}
            </View>
          </View>
        ))}
      </View>
      <Hours hours={hours} />
    </Stack>
  );
}
