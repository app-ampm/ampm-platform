import { useStaffDestinations, useStaffHotels } from "@ampm/api-client";

/** The most the API hands over in one page, so the whole queue costs one request. */
const PAGE = { limit: 100 } as const;

/**
 * Where each hotel is, for the drawing beside it in the queue: an enquiry carries only the hotel's name.
 * Null while the catalogue loads, for a hotel past its first page, and for a role that may not read it.
 *
 *   const placeOf = useHotelPlaces();
 *   sceneFor(placeOf(enquiry.hotelId), enquiry.hotelId);
 */
export function useHotelPlaces(): (hotelId: string) => string | null {
  const hotels = useStaffHotels(PAGE);
  const destinations = useStaffDestinations();
  const names = new Map((destinations.data ?? []).map(({ id, name }) => [id, name]));
  const places = new Map(
    hotels.items.map(({ id, destinationId }) => [id, names.get(destinationId) ?? null]),
  );
  return (hotelId) => places.get(hotelId) ?? null;
}
