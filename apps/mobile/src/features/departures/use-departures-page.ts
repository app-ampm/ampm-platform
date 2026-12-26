import { useState } from "react";

import { useDepartures, useWeddingCars, useWeddingTravel } from "@ampm/api-client";
import { indiaDay, type LeavingHome, type WeddingProjectSummary } from "@ampm/core";

import { useCarPermissions } from "@/features/cars/use-car-permissions";
import { useMinute } from "@/features/inbox/use-minute";
import { openingDay } from "@/features/travel/travel-days";
import { useTravelPermissions } from "@/features/travel/use-travel-permissions";

import { leavingDays, leavingOn, leftBehind } from "./leaving";
import { useDeparturePermissions } from "./use-departure-permissions";

/** How often the page asks again on the day itself: others mark who has left too. */
const EVERY_MINUTE = 60_000;
const NOBODY: readonly LeavingHome[] = [];

/** The day somebody chose of this wedding; else today, or the next on which anybody goes home. */
function useDay(id: string, homes: readonly LeavingHome[], today: string) {
  const [chosen, setChosen] = useState<{ readonly id: string; readonly date: string } | null>(null);
  const days = leavingDays(homes);
  const wanted = chosen?.id === id ? chosen.date : null;
  const day = days.find(({ date }) => date === wanted) ?? openingDay(days, today);
  return { days, date: day?.date, setDay: (date: string) => setChosen({ id, date }) };
}

/**
 * The days the guests of one wedding go home, watched as they go: who has left, who is still here, and what whoever sees
 * them off needs.
 *
 *   const page = useDeparturesPage(projectId, wedding);
 */
export function useDeparturesPage(
  projectId: string | null | undefined,
  wedding: WeddingProjectSummary | undefined,
) {
  const id = projectId ?? "";
  const now = useMinute();
  const today = indiaDay(now);
  const rights = useDeparturePermissions(wedding);
  const readsTravel = useTravelPermissions(wedding).canOpen;
  const readsCars = useCarPermissions(wedding).canRead;
  const [isToday, setIsToday] = useState(false);
  const live = { refetchInterval: isToday ? EVERY_MINUTE : undefined };
  const isKnown = id !== "" && rights.canOpen;
  const departures = useDepartures(id, { enabled: isKnown, ...live });
  const travel = useWeddingTravel(id, { enabled: isKnown && readsTravel, ...live });
  const cars = useWeddingCars(id, { enabled: isKnown && readsCars, ...live });
  const homes = departures.data?.homes ?? NOBODY;
  const { days, date, setDay } = useDay(id, homes, today);
  if (isToday !== (date === today)) setIsToday(date === today);
  const read = { homes, journeys: travel.data?.journeys ?? [], cars: cars.data };
  const hasBegun = departures.data !== undefined && departures.data.from <= today;
  return {
    ...{ id, now, today, departures, days, date, setDay },
    canMark: rights.canMark && hasBegun,
    leaving: date === undefined ? [] : leavingOn(date, read),
    behind: rights.canMark && date === today ? leftBehind(homes, today) : null,
  };
}

export type DeparturesPage = ReturnType<typeof useDeparturesPage>;
