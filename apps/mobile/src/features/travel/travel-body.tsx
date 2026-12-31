import { indiaDay, type WeddingTravel } from "@ampm/core";
import { Stack } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { PartGate } from "@/components/part-gate";
import { CarSheets } from "@/features/cars/car-sheets";
import { CarsPart } from "@/features/cars/cars-part";
import { NoCarCard } from "@/features/cars/no-car-card";
import { firstWithoutCar } from "@/features/cars/no-car.format";

import { DayPick } from "./day-pick";
import { TravelDaysPart } from "./travel-days-part";
import { TravelSheets } from "./travel-sheets";
import { UntoldPart } from "./untold-part";
import type { TravelPage } from "./use-travel-page";

export interface TravelBodyProps {
  readonly page: TravelPage;
  readonly travel: WeddingTravel;
}

/** What lands and leaves that day, then who has not said how they come. */
function Trips({ page, travel }: TravelBodyProps) {
  const { id, day, cars, rights, openTravel } = page;
  return (
    <>
      <TravelDaysPart
        {...{ day }}
        cars={cars.data}
        onOpen={(journeyId) => openTravel({ sheet: "trip", journeyId })}
      />
      {rights.canReadWaiting ? (
        <UntoldPart
          projectId={id}
          missing={travel.missing}
          onPick={
            rights.canAdd
              ? (household, direction) =>
                  openTravel({ sheet: "form", target: { household, direction, journey: null } })
              : undefined
          }
        />
      ) : null}
    </>
  );
}

/** The one thing to do that day, for whoever may send a car: those who asked for one and have none. */
function WithoutCar({ page, travel }: TravelBodyProps) {
  const { day, cars, carRights, addPickup } = page;
  const isOver = !day || day.date < indiaDay(new Date());
  if (isOver || !cars.data || !carRights.canAdd) return null;
  const { journeys } = travel;
  const noCar = firstWithoutCar({ trips: day.trips, journeys, cars: cars.data });
  return noCar && <NoCarCard noCar={noCar} onGive={addPickup} />;
}

/** The cars of that day. */
function Cars({ page: { cars, carRights, day, openCars } }: Pick<TravelBodyProps, "page">) {
  return (
    <PartGate title="Cars" query={cars} testID="cars">
      {(read) => (
        <CarsPart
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

/** Every sheet that is opened over the page. */
function Sheets({ page, travel }: TravelBodyProps) {
  const { id, rights, carRights, cars, open, openTravel, openCars, addPickup } = page;
  const shared = { projectId: id, journeys: travel.journeys };
  return (
    <>
      <TravelSheets
        {...shared}
        canChange={rights.canChange}
        cars={cars.data}
        onGive={carRights.canAdd && cars.data ? addPickup : undefined}
        open={open.travel}
        onOpen={openTravel}
      />
      {cars.data ? (
        <CarSheets
          {...shared}
          cars={cars.data}
          rights={carRights}
          open={open.cars}
          onOpen={openCars}
        />
      ) : null}
    </>
  );
}

/**
 * A wedding's travel once it is read (ATravel): its days to choose from, a day's flights, trains and drives beside its
 * cars, and the homes that have not said yet.
 *
 *   <TravelBody page={page} travel={travel} />
 */
export function TravelBody({ page, travel }: TravelBodyProps) {
  const { days, day, setDay, carRights } = page;
  const trips = <Trips {...{ page, travel }} />;
  return (
    <Stack gap={5}>
      {day ? <DayPick {...{ days }} date={day.date} onDay={setDay} testID="travel-days" /> : null}
      {carRights.canRead ? (
        <PageColumns
          look="close"
          ratio={2.2}
          main={trips}
          side={
            <>
              <WithoutCar {...{ page, travel }} />
              <Cars page={page} />
            </>
          }
        />
      ) : (
        <Stack gap={9}>{trips}</Stack>
      )}
      <Sheets {...{ page, travel }} />
    </Stack>
  );
}
