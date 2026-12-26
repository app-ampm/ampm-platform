import { tripsOf, type Journey, type Ride, type TravelDirection, type Trip } from "@ampm/core";

/** One day on which guests travel, with what lands or leaves on it. */
export interface TravelDay {
  readonly date: string;
  readonly trips: Readonly<Record<TravelDirection, readonly Trip[]>>;
}

/** The days on which somebody travels or a car goes out, the first of them first: one leaves at night for the next day. */
export function travelDays(
  journeys: readonly Journey[],
  rides: readonly Pick<Ride, "date">[] = [],
): readonly TravelDay[] {
  const dates = [...new Set([...journeys, ...rides].map(({ date }) => date))].sort();
  return dates.map((date) => {
    const way = (direction: TravelDirection): readonly Trip[] =>
      tripsOf(journeys.filter((each) => each.date === date && each.direction === direction));
    return { date, trips: { arrival: way("arrival"), departure: way("departure") } };
  });
}

/** The day a page opens on: today, or the next on which somebody travels, or the last once all is over. */
export const openingDay = <Day extends { readonly date: string }>(
  days: readonly Day[],
  today: string,
): Day | undefined => days.find(({ date }) => date >= today) ?? days.at(-1);

/** The flight, train or drive a journey is on, as it now stands. */
export const tripWith = (journeys: readonly Journey[], journeyId: string): Trip | null =>
  tripsOf(journeys).find((trip) => trip.journeys.some(({ id }) => id === journeyId)) ?? null;
