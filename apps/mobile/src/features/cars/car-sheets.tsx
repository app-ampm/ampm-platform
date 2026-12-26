import { useRemoveCar, useRemoveRide } from "@ampm/api-client";
import { hasLeft, type Car, type Journey, type WeddingCars } from "@ampm/core";
import { ConfirmSheet } from "@ampm/ui";

import { peopleWords } from "@/features/guests/guests.format";
import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { CarFormSheet } from "./car-form-sheet";
import { rideTitle } from "./cars.format";
import { RideFormSheet } from "./ride-form-sheet";
import { RideSheet } from "./ride-sheet";
import { changeOfRide, type RideTarget } from "./ride-target";
import { carRides, type CarRide } from "./trip-cars";
import type { CarPermissions } from "./use-car-permissions";

/** Which sheet of the cars is open, and on what: one at a time. */
export type CarSheet =
  | { readonly sheet: "ride"; readonly rideId: string }
  | { readonly sheet: "ride-form"; readonly target: RideTarget }
  | { readonly sheet: "ride-off"; readonly own: CarRide }
  /** With `then`, whom the new car was wanted for: their ride's form opens as soon as it is saved. */
  | { readonly sheet: "car"; readonly car: Car | null; readonly then?: RideTarget }
  | { readonly sheet: "car-off"; readonly car: Car };

interface AskProps<What> {
  readonly projectId: string;
  readonly what: What | null;
  readonly onClose: () => void;
}

function RideOffSheet({ projectId, what, onClose }: AskProps<CarRide>) {
  const shown = useLast(what);
  const remove = useRemoveRide(projectId);
  const send = useSheetChange(onClose);
  if (!shown) return null;
  const { ride } = shown;
  const left = ride.people.filter((person) => !hasLeft(person)).length;
  return (
    <ConfirmSheet
      open={what !== null}
      onClose={onClose}
      title={`Call off ${rideTitle(shown)}?`}
      description={
        left === 0
          ? "Nobody is waiting for it any more."
          : `${peopleWords(left)} then ${left === 1 ? "has" : "have"} no car, until you give them another.`
      }
      confirmLabel="Call it off"
      destructive
      loading={remove.isPending}
      onConfirm={() =>
        send(remove, ride.id, () => ({ title: `${rideTitle(shown)}: called off`, tone: "success" }))
      }
      testID="ride-off-sheet"
    />
  );
}

function CarOffSheet({ projectId, what, onClose }: AskProps<Car>) {
  const shown = useLast(what);
  const remove = useRemoveCar(projectId);
  const send = useSheetChange(onClose);
  if (!shown) return null;
  return (
    <ConfirmSheet
      open={what !== null}
      onClose={onClose}
      title={`Take ${shown.name} off the wedding?`}
      description="It can’t be given to guests any more. A car that still has to go somewhere stays until its guests are in another."
      confirmLabel="Take it off"
      destructive
      loading={remove.isPending}
      onConfirm={() =>
        send(remove, shown.id, () => ({ title: `${shown.name}: taken off`, tone: "success" }))
      }
      testID="car-off-sheet"
    />
  );
}

export interface CarSheetsProps {
  readonly projectId: string;
  readonly journeys: readonly Journey[];
  readonly cars: WeddingCars;
  readonly rights: CarPermissions;
  readonly open: CarSheet | null;
  readonly onOpen: (sheet: CarSheet | null) => void;
}

/**
 * Every sheet of the wedding's cars: a ride, its form, a car's form, and the two that ask first.
 *
 *   <CarSheets {...{ projectId, journeys, cars, rights, open }} onOpen={setOpen} />
 */
export function CarSheets({ projectId, journeys, cars, rights, open, onOpen }: CarSheetsProps) {
  const onClose = (): void => onOpen(null);
  const shared = { projectId, onClose };
  const rideId = open?.sheet === "ride" ? open.rideId : null;
  const then = open?.sheet === "car" ? open.then : undefined;
  // A ride needs a car: after the first one is saved, its form waits until the page has read it.
  const isRide = open?.sheet === "ride-form" && cars.cars.length > 0;
  return (
    <>
      <RideSheet
        own={carRides(cars).find(({ ride }) => ride.id === rideId) ?? null}
        onClose={onClose}
        onChange={
          rights.canChange
            ? ({ ride }) => onOpen({ sheet: "ride-form", target: changeOfRide(ride, journeys) })
            : undefined
        }
        onCallOff={rights.canRemove ? (own) => onOpen({ sheet: "ride-off", own }) : undefined}
      />
      <RideFormSheet {...{ ...shared, journeys, cars }} target={isRide ? open.target : null} />
      <CarFormSheet
        {...shared}
        cars={cars.cars}
        target={open?.sheet === "car" ? (open.car ?? "new") : null}
        onSaved={then && (() => onOpen({ sheet: "ride-form", target: then }))}
        onRemove={rights.canRemove ? (car) => onOpen({ sheet: "car-off", car }) : undefined}
      />
      <RideOffSheet {...shared} what={open?.sheet === "ride-off" ? open.own : null} />
      <CarOffSheet {...shared} what={open?.sheet === "car-off" ? open.car : null} />
    </>
  );
}
