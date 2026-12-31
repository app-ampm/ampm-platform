import type { Trip } from "@ampm/core";
import { Button, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

import type { NoCar } from "./no-car.format";

export interface NoCarCardProps {
  readonly noCar: NoCar;
  /** Opens the form for their car. */
  readonly onGive: (trip: Trip) => void;
}

/**
 * Those who land and have nobody to meet them (ATravel's "The Iyers have no car"), on the page's one ivory card: when they
 * come, which car is free then, and the way to give it to them.
 *
 *   <NoCarCard noCar={noCar} onGive={giveCar} />
 */
export function NoCarCard({ noCar, onGive }: NoCarCardProps) {
  const { trip, title, text, action } = noCar;
  return (
    <Panel tone="ivory" title={title} testID="travel-no-car">
      <Text className="text-md">{text}</Text>
      <Button
        size="lg"
        fullWidth
        className="mt-1.5"
        onPress={() => onGive(trip)}
        testID="travel-give"
      >
        {action}
      </Button>
    </Panel>
  );
}
