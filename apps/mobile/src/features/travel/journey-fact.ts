import { dayOfWeek, journeyWithCity, type Journey, type WeddingCars } from "@ampm/core";

import type { FactRow } from "@/components/fact-rows";
import { hereSince } from "@/features/arrivals/arrivals.format";
import { tripCarFault, tripCarSummary } from "@/features/cars/cars.format";
import { carsOfTrip } from "@/features/cars/trip-cars";

import { fieldWords } from "./journey-form";
import { leftWords, newsOf, WAYS } from "./travel.format";

/** Which car meets them: "Van 3, Suresh"; else that they want one, and have none yet. */
function carWords(journey: Journey, cars: WeddingCars | undefined): string | null {
  const own = cars && carsOfTrip({ journeys: [journey] }, cars);
  if (own && own.rides.length > 0) return tripCarSummary(own);
  if (!journey.needsPickup) return null;
  const asked = fieldWords(journey.direction, journey.mode).needsPickup;
  return [asked, own && tripCarFault(own)].filter(Boolean).join(". ");
}

/** After a comma: "by road from Jaipur", while "6E 2131" and "AI 471" stay as they are. */
const afterComma = (words: string): string =>
  words.replace(/^[A-Z](?=[a-z])/, (first) => first.toLowerCase());

/** "Here since 10:52", "40 min late". */
function newsWords(journey: Journey): readonly string[] {
  const since = hereSince(journey);
  return newsOf([journey]).map(({ key, label }) =>
    key === "here" && since !== null ? `${label} since ${since}` : label,
  );
}

/**
 * One journey of a household as a fact: which way and on what, when, and under it what is new of it, who is on it and which
 * car they have. No cars for whoever may not read them.
 *
 *   <FactRows isStacked items={journeys.map((journey) => journeyFact(journey, cars.data))} />
 */
export const journeyFact = (journey: Journey, cars: WeddingCars | undefined): FactRow => ({
  key: journey.id,
  label: `${WAYS[journey.direction].tab}, ${afterComma(journeyWithCity(journey))}`,
  value: [dayOfWeek(journey.date), journey.time].filter(Boolean).join(", "),
  detail: [
    ...newsWords(journey),
    journey.people.map(({ name }) => name).join(", "),
    carWords(journey, cars),
    leftWords({ journeys: [journey] }),
    journey.notes,
  ]
    .filter(Boolean)
    .join(". "),
});
