import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  hotelEnquiryEventView,
  type HotelEnquiryEventCreateRequest,
  type HotelEnquiryEventView,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { STAFF_ENQUIRIES_QUERY_KEY } from "./use-staff-enquiries";

/**
 * Add to an enquiry's timeline (`POST /consultancy-admin/enquiries/:id/events`, TW-27, D-261): a hotel's
 * reply (staff-only, with `clientSummary` as what the client reads of it), a negotiation note
 * (staff-only), or an update for the client. Telling the client can also move the enquiry on, so success
 * refreshes the queue, the pipeline's counts, this enquiry and its client preview (all under
 * STAFF_ENQUIRIES_QUERY_KEY).
 *
 *   const add = useAddEnquiryEvent(enquiry.id);
 *   add.mutate({
 *     eventType: "hotel_response",
 *     summary: "Free on the 13th, net rate 18,000",
 *     clientSummary: "Your dates are free.",
 *     internalOnly: true,
 *     documentId: null,
 *   });
 */
export function useAddEnquiryEvent(enquiryId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<HotelEnquiryEventView, Error, HotelEnquiryEventCreateRequest>({
    mutationFn: (body) =>
      api.request(`/consultancy-admin/enquiries/${enquiryId}/events`, {
        method: "POST",
        body,
        schema: hotelEnquiryEventView,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: STAFF_ENQUIRIES_QUERY_KEY });
    },
  });
}
