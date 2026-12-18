import { useQuery } from "@tanstack/react-query";
import {
  hotelClientPreview,
  hotelEnquiryClientDetailView,
  type HotelClientPreview,
  type HotelEnquiryClientDetailView,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { staffEnquiryQueryKey } from "./use-staff-enquiries";
import { staffHotelQueryKey } from "./use-staff-hotels";

/*
 * Staff "Preview as client" (TW-21, D-236): a hotel, or an enquiry, built by the client's own serializer,
 * so staff see what the client sees and nothing more. Read-only; nested under the staff record's key so
 * any write to the record refreshes its preview too.
 */

/**
 * The client hotel page for a hotel in any status (`GET /hotels-admin/hotels/:id/client-preview`).
 *
 *   const preview = useHotelClientPreview(hotelId);
 *   preview.data?.visibleToClients; // false for a draft
 */
export function useHotelClientPreview(hotelId: string) {
  const api = useApiClient();
  return useQuery<HotelClientPreview>({
    queryKey: [...staffHotelQueryKey(hotelId), "client-preview"],
    queryFn: ({ signal }) =>
      api.get(`/hotels-admin/hotels/${hotelId}/client-preview`, hotelClientPreview, signal),
    enabled: Boolean(hotelId),
  });
}

/**
 * The client's view of an enquiry (`GET /consultancy-admin/enquiries/:id/preview`).
 *
 *   const preview = useEnquiryClientPreview(enquiryId);
 */
export function useEnquiryClientPreview(enquiryId: string) {
  const api = useApiClient();
  return useQuery<HotelEnquiryClientDetailView>({
    queryKey: [...staffEnquiryQueryKey(enquiryId), "client-preview"],
    queryFn: ({ signal }) =>
      api.get(
        `/consultancy-admin/enquiries/${enquiryId}/preview`,
        hotelEnquiryClientDetailView,
        signal,
      ),
    enabled: Boolean(enquiryId),
  });
}
