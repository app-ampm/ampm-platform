import { useHotel } from "@ampm/api-client";
import type { HotelDetailView } from "@ampm/core";

export interface EnquiryHotel {
  readonly hotel: HotelDetailView | undefined;
  /** The hotel's name, or "Your hotel" until it arrives, or when it is no longer in the client's reach. */
  readonly name: string;
}

/**
 * The hotel an enquiry is about. The enquiry carries only its id; the name and the picture come through
 * the shared hotel query. An empty id (the enquiry has not loaded) asks for nothing.
 */
export function useEnquiryHotel(hotelId: string): EnquiryHotel {
  const { data: hotel } = useHotel(hotelId);
  return { hotel, name: hotel?.name ?? "Your hotel" };
}
