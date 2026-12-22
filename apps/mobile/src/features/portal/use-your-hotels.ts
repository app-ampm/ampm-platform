import { useHotelEnquiries, useSavedHotels } from "@ampm/api-client";
import type { HotelEnquiryClientView, SavedHotelView } from "@ampm/core";

import { latestByHotel, type SavedStatus } from "./saved-status.format";
import { useEnquiryStatus } from "./use-enquiry-status";

/** One hotel the client kept, with where their enquiry to it stands. */
export interface YourHotel {
  readonly entry: SavedHotelView;
  readonly status: SavedStatus;
}

export interface YourHotels {
  readonly hotels: readonly YourHotel[];
  readonly saved: readonly SavedHotelView[];
  readonly enquiries: readonly HotelEnquiryClientView[];
  /** Until both are in: a hotel can't be said to be unasked before the enquiries are known. */
  readonly isPending: boolean;
  readonly isError: boolean;
}

/**
 * The hotels the client kept, joined to their enquiries: the shortlist carries no status of its own, so
 * a hotel with an enquiry says where that stands and any other says it is saved.
 */
export function useYourHotels(canAsk: boolean): YourHotels {
  const saved = useSavedHotels();
  const enquiries = useHotelEnquiries({}, { enabled: canAsk });
  const { statusOf } = useEnquiryStatus();
  const byHotel = latestByHotel(enquiries.items);
  const now = new Date();
  return {
    hotels: saved.items.map((entry) => ({
      entry,
      status: statusOf(byHotel.get(entry.hotel.id), now),
    })),
    saved: saved.items,
    enquiries: enquiries.items,
    isPending: saved.isPending || (canAsk && enquiries.isPending),
    isError: saved.isError,
  };
}
