import { useHotel, useSavedHotels } from "@ampm/api-client";
import type { HotelDetailView } from "@ampm/core";

export interface EnquiryHotel {
  readonly hotel: HotelDetailView | undefined;
  /** The hotel's name, or "Your hotel" until it arrives, or when they may read neither it nor its name. */
  readonly name: string;
}

/**
 * The hotel an enquiry is about. The enquiry carries only its id; the name and the picture come through
 * the shared hotel query. A client whose plan has ended is refused the hotel but keeps the names of those
 * they saved (permission-matrix §3), so a refused hotel is named from their saved ones. An empty id (the
 * enquiry has not loaded) asks for nothing.
 */
export function useEnquiryHotel(hotelId: string): EnquiryHotel {
  const { data: hotel, isError } = useHotel(hotelId);
  const saved = useSavedHotels({}, { enabled: isError });
  const kept = saved.items.find((entry) => entry.hotel.id === hotelId)?.hotel;
  return { hotel, name: hotel?.name ?? kept?.name ?? "Your hotel" };
}
