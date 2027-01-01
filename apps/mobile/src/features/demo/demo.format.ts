import { capitalised, countWord, type HotelView } from "@ampm/core";

type PlacedHotel = Pick<HotelView, "destination">;

const placeCount = (hotels: readonly PlacedHotel[]): number =>
  new Set(hotels.map((hotel) => hotel.destination.id)).size;

/** What AMPM chose for the demo, in words: "three places, one real hotel in each", or "six real hotels in three places". */
function hotelsInWords(hotels: readonly PlacedHotel[]): string {
  const places = placeCount(hotels);
  if (hotels.length === 1) return "one real hotel to look inside";
  if (places === hotels.length) return `${countWord(places)} places, one real hotel in each`;
  if (places === 1)
    return `${countWord(hotels.length)} real hotels in ${hotels[0]?.destination.name}`;
  return `${countWord(hotels.length)} real hotels in ${countWord(places)} places`;
}

/**
 * The line under the demo home's title, from the hotels AMPM chose for it: "Three places, one real hotel in each, and a
 * sample wedding."; nothing before there is anything to look at.
 */
export function demoLine(hotels: readonly PlacedHotel[], hasSample: boolean): string | undefined {
  if (hotels.length === 0) return hasSample ? "A sample wedding to walk through." : undefined;
  return `${capitalised(hotelsInWords(hotels))}${hasSample ? ", and a sample wedding" : ""}.`;
}

/** The heading over the hotels: "One real hotel in each", or that they are real where a place has more than one. */
export function hotelsTitle(hotels: readonly PlacedHotel[]): string {
  return hotels.length > 1 && placeCount(hotels) === hotels.length
    ? "One real hotel in each"
    : "Real hotels to look inside";
}
