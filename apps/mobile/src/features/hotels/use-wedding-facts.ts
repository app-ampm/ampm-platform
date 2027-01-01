import { useDestinations, useHotelEnquiries, useWeddingDetails } from "@ampm/api-client";

import { weddingDates } from "./search.format";

/**
 * What AMPM already knows about the wedding, to start a search from: the places on offer, the dates the
 * client gave, and the number of guests on their latest enquiry (asked only of an account that may ask).
 *
 *   const { places, dates, guests } = useWeddingFacts(canAsk);
 */
export function useWeddingFacts(canAsk: boolean) {
  const places = useDestinations().data?.items ?? [];
  const wedding = useWeddingDetails().data;
  const enquiries = useHotelEnquiries({}, { enabled: canAsk });
  return {
    places,
    wedding,
    /** "12 to 14 Feb 2027", or null while the client has not decided. */
    dates: weddingDates(wedding),
    guests: enquiries.items[0]?.guestEstimate ?? null,
    enquiries: enquiries.items,
  };
}

export type WeddingFacts = ReturnType<typeof useWeddingFacts>;
