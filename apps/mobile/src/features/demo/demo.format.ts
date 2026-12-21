import { capitalised, countWord, type HotelView } from "@ampm/core";

/**
 * The demo home's title, from the hotels AMPM chose for it: "Three places, one real hotel in each", or
 * "Six real hotels in three places" when a place has more than one.
 */
export function demoTitle(hotels: readonly Pick<HotelView, "destination">[]): string {
  const places = new Set(hotels.map((hotel) => hotel.destination.id)).size;
  if (hotels.length === 0) return "Your AMPM demo";
  if (hotels.length === 1) return "One real hotel to look inside";
  if (places === hotels.length)
    return `${capitalised(countWord(places))} places, one real hotel in each`;
  if (places === 1)
    return `${capitalised(countWord(hotels.length))} real hotels in ${hotels[0]?.destination.name}`;
  return `${capitalised(countWord(hotels.length))} real hotels in ${countWord(places)} places`;
}
