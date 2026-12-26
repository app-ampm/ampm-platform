import { useState } from "react";

import { useArrivalsDay, useWeddingCars, useWeddingTravel } from "@ampm/api-client";
import { indiaDay, type Journey, type WeddingProjectSummary, type WeddingTravel } from "@ampm/core";

import { useCarPermissions } from "@/features/cars/use-car-permissions";
import { useMinute } from "@/features/inbox/use-minute";
import { openingDay, travelDays } from "@/features/travel/travel-days";
import { countOf } from "@/features/travel/travel.format";
import { useTravelPermissions } from "@/features/travel/use-travel-permissions";

import { arrivalsOf } from "./arrivals.format";
import { arrivingOn } from "./arriving";

/** How often the page asks again on the day itself: others mark who is here too. */
const EVERY_MINUTE = 60_000;

/** The day somebody chose of this wedding; else today, or the next on which anybody comes. */
function useDay(id: string, travel: WeddingTravel | undefined, today: string) {
  const [chosen, setChosen] = useState<{ readonly id: string; readonly date: string } | null>(null);
  const coming = travel ? arrivalsOf(travel).filter((journey) => countOf([journey]) > 0) : [];
  const days = travelDays(coming);
  const date = chosen?.id === id ? chosen.date : null;
  const day = days.find((each) => each.date === date) ?? openingDay(days, today);
  return { coming, days, date: day?.date, setDay: (next: string) => setChosen({ id, date: next }) };
}

/** Those of the last day before this one whom nobody marked: a flight that lands after midnight is one of them. */
const leftBehind = (coming: readonly Journey[], today: string): readonly Journey[] => {
  const open = coming.filter(({ date, arrivedAt }) => date < today && arrivedAt === null);
  const last = open
    .map(({ date }) => date)
    .sort()
    .at(-1);
  return open.filter(({ date }) => date === last);
};

/**
 * The day the guests of one wedding come, watched as it goes: who is here, who is due, and what whoever meets them needs.
 *
 *   const page = useArrivalsPage(projectId, wedding);
 */
export function useArrivalsPage(
  projectId: string | null | undefined,
  wedding: WeddingProjectSummary | undefined,
) {
  const id = projectId ?? "";
  const now = useMinute();
  const today = indiaDay(now);
  const rights = useTravelPermissions(wedding);
  const carRights = useCarPermissions(wedding);
  const [isToday, setIsToday] = useState(false);
  const live = { refetchInterval: isToday ? EVERY_MINUTE : undefined };
  const travel = useWeddingTravel(id, { enabled: id !== "" && rights.canOpen, ...live });
  const cars = useWeddingCars(id, { enabled: id !== "" && carRights.canRead, ...live });
  const { coming, days, date, setDay } = useDay(id, travel.data, today);
  if (isToday !== (date === today)) setIsToday(date === today);
  const homes = useArrivalsDay(id, date ?? "", { enabled: date !== undefined, ...live });
  const read = { journeys: coming, cars: cars.data, homes: homes.data };
  return {
    ...{ id, now, today, travel, cars, homes, days, date, setDay },
    canMark: rights.canChange,
    readsCars: carRights.canRead,
    arriving: date === undefined ? [] : arrivingOn(date, read),
    behind: rights.canChange && date === today ? leftBehind(coming, today) : [],
  };
}

export type ArrivalsPage = ReturnType<typeof useArrivalsPage>;
