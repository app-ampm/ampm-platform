import { Button } from "@ampm/ui";

import { useDriversSheet } from "@/features/cars/use-drivers-sheet";
import { CAN_SAVE_FILES } from "@/features/admin/download-file";

import type { TravelPage } from "./use-travel-page";

/**
 * Over the travel page (ATravel, D-389): the day's sheet for the drivers, and a pickup for anybody who comes or goes that
 * day. Neither before there is a car to send, and neither in gold: whoever waits for a car stands on the ivory card.
 *
 *   <TravelActions {...page} />
 */
export function TravelActions({ id, day, cars, carRights, addPickup }: TravelPage) {
  const { print, isPrinting } = useDriversSheet(id);
  if (!day || !cars.data?.cars.length) return null;
  const isOut = cars.data.rides.some(({ date }) => date === day.date);
  return (
    <>
      {carRights.canPrint && CAN_SAVE_FILES && isOut ? (
        <Button
          variant="secondary"
          loading={isPrinting}
          onPress={() => print(day.date)}
          testID="travel-print"
        >
          Print for drivers
        </Button>
      ) : null}
      {carRights.canAdd ? (
        <Button variant="secondary" onPress={() => addPickup(null)} testID="travel-add-pickup">
          Add a pickup
        </Button>
      ) : null}
    </>
  );
}
