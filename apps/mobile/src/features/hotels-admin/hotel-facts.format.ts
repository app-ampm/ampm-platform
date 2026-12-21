import type { HotelStaffDetailView } from "@ampm/core";

import type { FactRow } from "@/components/fact-rows";

import { buyoutChoiceLabel, parallelChoiceLabel } from "./hotels-admin.format";

/*
 * The hotel page's facts (Admin-Hotel's "Good to know", Admin-Rates' "Terms"): only what the hotel gave,
 * so a missing answer is left out and never read as "no". No fetching, no rules.
 */

/** "24 km, 45 min"; null when the hotel gave neither. */
function journey(distanceKm: number | null, minutes: number | null): string | null {
  const parts = [
    distanceKm === null ? null : `${distanceKm} km`,
    minutes === null ? null : `${minutes} min`,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : null;
}

/** What the kitchen cooks: "Pure veg", "Veg and non-veg, separate kitchens", else null. */
function kitchen(hotel: HotelStaffDetailView): string | null {
  if (hotel.isPureVegetarian === true) return "Pure veg";
  if (hotel.hasSeparateVegKitchen === true) return "Veg and non-veg, separate kitchens";
  if (hotel.hasSeparateVegKitchen === false) return "Veg and non-veg, one kitchen";
  return hotel.isPureVegetarian === false ? "Veg and non-veg" : null;
}

function alcohol({ servesAlcohol }: HotelStaffDetailView): string | null {
  if (servesAlcohol === null) return null;
  return servesAlcohol ? "Served" : "Not served";
}

interface Fact {
  readonly key: string;
  readonly label: string;
  readonly value: string | null;
  readonly detail?: string | null | undefined;
}

const given = (facts: readonly Fact[]): FactRow[] =>
  facts.flatMap(({ detail, ...fact }) =>
    fact.value === null ? [] : [{ ...fact, detail: detail ?? undefined }],
  );

/** A place and how far it is: the journey, with the place's name under it, or the name alone. */
function trip(key: string, label: string, name: string | null, distance: string | null): Fact {
  return distance === null
    ? { key, label, value: name }
    : { key, label, value: distance, detail: name };
}

/** What a client may be told of the hotel beside its rooms and venues: food, drink and how to get there. */
export function goodToKnowFacts(hotel: HotelStaffDetailView): FactRow[] {
  return given([
    { key: "kitchen", label: "Kitchen", value: kitchen(hotel) },
    { key: "cuisines", label: "Food", value: hotel.cuisines?.join(", ") || null },
    { key: "alcohol", label: "Alcohol", value: alcohol(hotel) },
    trip(
      "airport",
      "Airport",
      hotel.airportName,
      journey(hotel.airportDistanceKm, hotel.airportDriveMinutes),
    ),
    trip(
      "station",
      "Station",
      hotel.railwayStationName,
      journey(hotel.railwayDistanceKm, hotel.railwayDriveMinutes),
    ),
    {
      key: "city",
      label: "City centre",
      value: journey(hotel.cityCentreDistanceKm, hotel.cityCentreDriveMinutes),
    },
    { key: "access", label: "Getting in", value: hotel.accessNotes },
  ]);
}

/** The hotel's booking terms, which clients are never sent (decision 12). */
export function bookingTermFacts(hotel: HotelStaffDetailView): FactRow[] {
  return given([
    {
      key: "buyout",
      label: "Whole hotel",
      value: hotel.weddingBuyoutPolicy ? buyoutChoiceLabel(hotel.weddingBuyoutPolicy) : null,
    },
    {
      key: "min-rooms",
      label: "Fewest rooms",
      value: hotel.minRoomsWithoutBuyout === null ? null : `${hotel.minRoomsWithoutBuyout}`,
    },
    {
      key: "min-nights",
      label: "Fewest nights",
      value: hotel.minNights === null ? null : `${hotel.minNights}`,
    },
    {
      key: "parallel",
      label: "Other events",
      value: hotel.parallelFunctions ? parallelChoiceLabel(hotel.parallelFunctions) : null,
    },
    { key: "booking-notes", label: "Notes", value: hotel.bookingNotes },
  ]);
}
