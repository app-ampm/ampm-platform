import { useState } from "react";

import { useWeddingCars, useWeddingTravel } from "@ampm/api-client";
import {
  indiaDay,
  type Trip,
  type WeddingCars,
  type WeddingProjectSummary,
  type WeddingTravel,
} from "@ampm/core";

import type { CarSheet } from "@/features/cars/car-sheets";
import { newRide } from "@/features/cars/ride-target";
import { useCarPermissions } from "@/features/cars/use-car-permissions";

import { openingDay, travelDays } from "./travel-days";
import type { TravelSheet } from "./travel-sheets";
import { useTravelPermissions } from "./use-travel-permissions";

interface OpenSheets {
  readonly travel: TravelSheet | null;
  readonly cars: CarSheet | null;
}

const NONE: OpenSheets = { travel: null, cars: null };

/** The day somebody chose of this wedding; else today, or the next on which anybody travels. */
function useShownDay(id: string, travel?: WeddingTravel, cars?: WeddingCars) {
  const [chosen, setChosen] = useState<{ readonly id: string; readonly date: string } | null>(null);
  const days = travelDays(travel?.journeys ?? [], cars?.rides);
  const date = chosen?.id === id ? chosen.date : null;
  const day = days.find((each) => each.date === date) ?? openingDay(days, indiaDay(new Date()));
  return { days, day, setDay: (next: string): void => setChosen({ id, date: next }) };
}

/**
 * One wedding's travel with its cars: the day that is shown, the one that matters now first, and which sheet is open over
 * it.
 *
 *   const page = useTravelPage(projectId, wedding);
 */
export function useTravelPage(
  projectId: string | null | undefined,
  wedding: WeddingProjectSummary | undefined,
) {
  const id = projectId ?? "";
  const rights = useTravelPermissions(wedding);
  const carRights = useCarPermissions(wedding);
  const travel = useWeddingTravel(id, { enabled: id !== "" && rights.canOpen });
  const cars = useWeddingCars(id, { enabled: id !== "" && carRights.canRead });
  const [open, setOpen] = useState<OpenSheets>(NONE);
  const { days, day, setDay } = useShownDay(id, travel.data, cars.data);
  const openCars = (sheet: CarSheet | null): void => setOpen({ travel: null, cars: sheet });
  /** A pickup for those of a trip; without one, for whoever still waits that day. The first car is asked for first. */
  const addPickup = (trip: Trip | null): void => {
    if (!cars.data || !day) return;
    const target = newRide(trip, day, cars.data);
    if (cars.data.cars.length === 0) return openCars({ sheet: "car", car: null, then: target });
    openCars({ sheet: "ride-form", target });
  };
  return {
    id,
    rights,
    carRights,
    travel,
    cars,
    days,
    day,
    setDay,
    open,
    openTravel: (sheet: TravelSheet | null): void => setOpen({ travel: sheet, cars: null }),
    openCars,
    addPickup,
  };
}

export type TravelPage = ReturnType<typeof useTravelPage>;
