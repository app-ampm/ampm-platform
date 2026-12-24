import { useHotel } from "@ampm/api-client";
import type { HotelDetailView, HotelEnquiryClientView } from "@ampm/core";

type AskedHotel = Pick<HotelEnquiryClientView, "hotelId" | "hotelName">;

/**
 * What a client calls the hotel of their enquiry: its name, or "Your hotel" until the enquiry arrives and
 * when the hotel's record is gone. The name comes with the enquiry because a client whose plan has ended
 * may not open the hotel itself (D-312).
 *
 * @example
 * enquiryHotelName(enquiry); // "The Lake Pavilion"
 */
export function enquiryHotelName(enquiry: AskedHotel | undefined): string {
  return enquiry?.hotelName ?? "Your hotel";
}

export interface EnquiryHotel {
  /** The hotel itself, for its picture; undefined until it arrives, and for good when it is refused. */
  readonly hotel: HotelDetailView | undefined;
  /** The hotel is still on its way. False with no hotel means there will be none to show. */
  readonly isReading: boolean;
  readonly name: string;
}

/** The hotel an enquiry is about: its name from the enquiry, its picture through the shared hotel query. */
export function useEnquiryHotel(enquiry: AskedHotel): EnquiryHotel {
  const { data: hotel, isPending } = useHotel(enquiry.hotelId);
  return { hotel, isReading: isPending, name: enquiryHotelName(enquiry) };
}
