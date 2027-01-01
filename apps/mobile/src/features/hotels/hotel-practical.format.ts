import { figureText, type HotelAccessClientView, type HotelFoodClientView } from "@ampm/core";

/*
 * What stands on the hotel page's ivory band: how to get there, the food, what is at the hotel. An answer the hotel did
 * not give is left out, never read as "no". No fetching, no rules.
 */

export interface Journey {
  readonly key: string;
  /** "26 km", or the drive where the hotel gave that alone. */
  readonly figure: string;
  readonly place: string;
  readonly detail: string | null;
}

interface Leg {
  readonly key: string;
  readonly place: string;
  readonly km: number | null;
  readonly minutes: number | null;
}

const legs = (access: HotelAccessClientView): readonly Leg[] => [
  {
    key: "centre",
    place: "City centre",
    km: access.cityCentreDistanceKm,
    minutes: access.cityCentreDriveMinutes,
  },
  {
    key: "railway",
    place: access.railwayStationName ?? "Railway station",
    km: access.railwayDistanceKm,
    minutes: access.railwayDriveMinutes,
  },
  {
    key: "airport",
    place: access.airportName ?? "Airport",
    km: access.airportDistanceKm,
    minutes: access.airportDriveMinutes,
  },
];

/** The ways there the hotel gave a distance or a drive for, the nearest place first. */
export function journeys(access: HotelAccessClientView): Journey[] {
  return legs(access).flatMap(({ key, place, km, minutes }) => {
    const drive = minutes === null ? null : `${figureText(minutes)} minutes`;
    if (km !== null) return [{ key, place, figure: `${figureText(km)} km`, detail: drive }];
    return minutes === null
      ? []
      : [{ key, place, figure: `${figureText(minutes)} min`, detail: "by car" }];
  });
}

/** Where it is and what else to know of the way, a line each: its address, its part of town, the hotel's own notes. */
export function whereLines(address: string | null, access: HotelAccessClientView): string[] {
  const region = [access.state, access.postalCode].filter(Boolean).join(" ");
  const area = [access.locality, access.city, region].filter(Boolean).join(", ");
  // A named airport or station without a distance has no row of its own.
  const named = legs(access)
    .filter(({ km, minutes }) => km === null && minutes === null)
    .map(({ key }) =>
      key === "airport" ? access.airportName : key === "railway" ? access.railwayStationName : null,
    );
  return [address ?? (area || null), ...named, access.accessNotes].filter((line): line is string =>
    Boolean(line),
  );
}

export interface FoodRow {
  readonly key: string;
  readonly label: string;
  readonly value: string;
}

const yesOrNo = (answer: boolean) => (answer ? "Yes" : "No");

/** The kitchen's answers, a row each: "Separate veg kitchen, Yes", "Alcohol, Served". */
export function foodRows(food: HotelFoodClientView): FoodRow[] {
  const { hasSeparateVegKitchen, isPureVegetarian, servesAlcohol, cuisines } = food;
  return [
    hasSeparateVegKitchen === null
      ? null
      : { key: "kitchen", label: "Separate veg kitchen", value: yesOrNo(hasSeparateVegKitchen) },
    isPureVegetarian === null
      ? null
      : { key: "vegetarian", label: "Pure vegetarian", value: yesOrNo(isPureVegetarian) },
    servesAlcohol === null
      ? null
      : { key: "alcohol", label: "Alcohol", value: servesAlcohol ? "Served" : "Not served" },
    cuisines && cuisines.length > 0
      ? { key: "cuisines", label: "Cuisines", value: cuisines.join(", ") }
      : null,
  ].filter((row): row is FoodRow => row !== null);
}
