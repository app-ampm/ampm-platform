import { z } from "zod";

import { uuid } from "./common.js";
import { demoCatalogueLimits, type DemoCatalogueLimits } from "./config.js";
import { hotelStatus } from "./hotels-admin.js";

/** The most hotels one request may name: far above any demo the limits allow, a guard on the body. */
export const HOTEL_DEMO_SET_MAX = 200;

/** A hotel in the demo set, with its destination: what the Demo hotels sheet lists (TW-21). */
export const hotelDemoSetHotel = z.object({
  hotelId: uuid,
  name: z.string(),
  status: hotelStatus,
  destinationId: uuid,
  destinationName: z.string(),
});
export type HotelDemoSetHotel = z.infer<typeof hotelDemoSetHotel>;

/** `GET /hotels-admin/demo-set`: the limits from configuration `demo.catalogue` and the hotels now in it. */
export const hotelDemoSetView = z.object({
  limits: demoCatalogueLimits,
  hotels: z.array(hotelDemoSetHotel),
});
export type HotelDemoSetView = z.infer<typeof hotelDemoSetView>;

/**
 * `PUT /hotels-admin/demo-set`: the whole demo set, which replaces the one stored; a hotel left out leaves
 * the demo. An empty list empties it.
 *
 * @example const body: HotelDemoSetRequest = { hotelIds: [udaipurPalaceId, goaResortId] };
 */
export const hotelDemoSetRequest = z
  .object({ hotelIds: z.array(uuid).max(HOTEL_DEMO_SET_MAX) })
  .strict()
  .refine((body) => new Set(body.hotelIds).size === body.hotelIds.length, {
    message: "Name each hotel once",
    path: ["hotelIds"],
  });
export type HotelDemoSetRequest = z.infer<typeof hotelDemoSetRequest>;

/** A demo hotel's place, enough to check the set against the limits. */
export interface DemoSetPlace {
  readonly destinationId: string;
  readonly destinationName: string;
}

/**
 * Why a demo set breaks the limits, or null when it fits (Q3, D-207): too many destinations, or too many
 * hotels in one. The API refuses with this text and the sheet shows it before saving.
 *
 *   demoSetBreach(places, { maxDestinations: 3, maxHotelsPerDestination: 1 });
 *   // "The demo shows at most 1 hotel in each destination. Udaipur has 2."
 */
export function demoSetBreach(
  places: readonly DemoSetPlace[],
  limits: DemoCatalogueLimits,
): string | null {
  const counts = new Map<string, { name: string; count: number }>();
  for (const place of places) {
    const seen = counts.get(place.destinationId);
    counts.set(place.destinationId, {
      name: place.destinationName,
      count: (seen?.count ?? 0) + 1,
    });
  }
  if (counts.size > limits.maxDestinations) {
    return `The demo shows at most ${plural(limits.maxDestinations, "destination")}. This set has ${counts.size}.`;
  }
  const crowded = [...counts.values()].find(
    (entry) => entry.count > limits.maxHotelsPerDestination,
  );
  if (crowded) {
    return `The demo shows at most ${plural(limits.maxHotelsPerDestination, "hotel")} in each destination. ${crowded.name} has ${crowded.count}.`;
  }
  return null;
}

function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}
