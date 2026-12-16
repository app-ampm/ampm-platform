import type {
  DemoCatalogueLimits,
  DestinationListItemView,
  HotelDemoSetHotel,
  HotelStaffView,
} from "@ampm/core";

/** A hotel the Demo hotels sheet offers, with where it is (the limits count destinations). */
export interface DemoCandidate {
  readonly hotelId: string;
  readonly name: string;
  readonly destinationId: string;
  readonly destinationName: string;
}

/**
 * The hotels to choose from: the demo set (which may hold hotels the list has not loaded yet) and the
 * loaded hotels, each once, by destination then name. A destination the list cannot name yet shows as
 * "Destination", and its hotels still count.
 *
 *   demoCandidates(demoSet.hotels, hotels.items, destinations.data ?? []);
 */
export function demoCandidates(
  demoSet: readonly HotelDemoSetHotel[],
  loaded: readonly HotelStaffView[],
  destinations: readonly DestinationListItemView[],
): DemoCandidate[] {
  const names = new Map(destinations.map((destination) => [destination.id, destination.name]));
  const byId = new Map<string, DemoCandidate>();
  for (const hotel of demoSet) byId.set(hotel.hotelId, hotel);
  for (const hotel of loaded) {
    if (byId.has(hotel.id)) continue;
    byId.set(hotel.id, {
      hotelId: hotel.id,
      name: hotel.name,
      destinationId: hotel.destinationId,
      destinationName: names.get(hotel.destinationId) ?? "Destination",
    });
  }
  return [...byId.values()].sort(
    (a, b) => a.destinationName.localeCompare(b.destinationName) || a.name.localeCompare(b.name),
  );
}

/** The candidates whose hotel or destination name holds the search. */
export function demoCandidatesMatching(
  candidates: readonly DemoCandidate[],
  search: string,
): readonly DemoCandidate[] {
  const needle = search.trim().toLowerCase();
  if (needle === "") return candidates;
  return candidates.filter(
    (candidate) =>
      candidate.name.toLowerCase().includes(needle) ||
      candidate.destinationName.toLowerCase().includes(needle),
  );
}

function count(n: number, noun: string): string {
  return `${n} ${noun}${n === 1 ? "" : "s"}`;
}

/** "Up to 3 destinations, 1 hotel in each." */
export function demoLimitsText(limits: DemoCatalogueLimits): string {
  return `Up to ${count(limits.maxDestinations, "destination")}, ${count(limits.maxHotelsPerDestination, "hotel")} in each.`;
}

/** "2 hotels in 2 destinations", or "No hotels in the demo". */
export function demoChosenText(chosen: readonly DemoCandidate[]): string {
  if (chosen.length === 0) return "No hotels in the demo";
  const destinations = new Set(chosen.map((candidate) => candidate.destinationId)).size;
  return `${count(chosen.length, "hotel")} in ${count(destinations, "destination")}`;
}
