import type { WeddingTravel } from "@ampm/core";
import { Stack, useLayoutAt } from "@ampm/ui";

import { PartGate } from "@/components/part-gate";
import { CarSheets } from "@/features/cars/car-sheets";
import { CarsPanel } from "@/features/cars/cars-panel";
import { Halves } from "@/features/guests/halves";

import { TravelDaysPart } from "./travel-days-part";
import { TravelSheets } from "./travel-sheets";
import { UntoldPanel } from "./untold-panel";
import type { TravelPage } from "./use-travel-page";

interface PartProps {
  readonly page: TravelPage;
}

function Days({ page }: PartProps) {
  const { days, day, cars, carRights, setDay, openTravel, addPickup } = page;
  return (
    <TravelDaysPart
      {...{ days, day }}
      cars={cars.data}
      onDay={setDay}
      onOpen={(journeyId) => openTravel({ sheet: "trip", journeyId })}
      onGive={carRights.canAdd ? addPickup : undefined}
    />
  );
}

/** The cars of that day; nothing for whoever may not read them. */
function Cars({ page: { cars, carRights, day, openCars } }: PartProps) {
  if (!carRights.canRead) return null;
  return (
    <PartGate title="The cars" query={cars} testID="cars">
      {(read) => (
        <CarsPanel
          cars={read}
          date={day?.date}
          rights={carRights}
          onRide={(rideId) => openCars({ sheet: "ride", rideId })}
          onCar={(car) => openCars({ sheet: "car", car })}
        />
      )}
    </PartGate>
  );
}

interface TravelBodyProps extends PartProps {
  readonly travel: WeddingTravel;
}

function Untold({ page: { id, rights, openTravel }, travel }: TravelBodyProps) {
  return (
    <UntoldPanel
      projectId={id}
      missing={travel.missing}
      onPick={
        rights.canAdd
          ? (household, direction) =>
              openTravel({ sheet: "form", target: { household, direction, journey: null } })
          : undefined
      }
    />
  );
}

/**
 * The day's trips over the width of a desk, with the cars and whoever has not said yet under them (Admin-Travel); on a phone
 * the trips and their cars, or those who have not said.
 */
function Parts({ page, travel }: TravelBodyProps) {
  const isDesk = useLayoutAt("lg");
  const days = <Days page={page} />;
  const cars = <Cars page={page} />;
  const both = (
    <Stack gap={4.5}>
      {days}
      {cars}
    </Stack>
  );
  if (!page.rights.canReadWaiting) return both;
  const isUnder = isDesk && page.carRights.canRead;
  const untold = {
    ...{ value: "untold", label: "Haven’t said", badge: travel.missing?.arrival, ratio: 1 },
    content: <Untold {...{ page, travel }} />,
  };
  const first = { value: "days", label: "By day", ratio: 2, content: isUnder ? cars : both };
  return (
    <Stack gap={4.5}>
      {isUnder ? days : null}
      <Halves halves={[first, untold]} testID="travel-half" />
    </Stack>
  );
}

/**
 * A wedding's travel once it is read, with every sheet over it.
 *
 *   <TravelBody page={page} travel={travel} />
 */
export function TravelBody({ page, travel }: TravelBodyProps) {
  const { id, rights, carRights, cars, open, openTravel, openCars, addPickup } = page;
  return (
    <>
      <Parts {...{ page, travel }} />
      <TravelSheets
        projectId={id}
        journeys={travel.journeys}
        canChange={rights.canChange}
        cars={cars.data}
        onGive={carRights.canAdd && cars.data ? addPickup : undefined}
        open={open.travel}
        onOpen={openTravel}
      />
      {cars.data ? (
        <CarSheets
          projectId={id}
          journeys={travel.journeys}
          cars={cars.data}
          rights={carRights}
          open={open.cars}
          onOpen={openCars}
        />
      ) : null}
    </>
  );
}
