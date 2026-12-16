import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  hotelInfoRequestBulkRefreshResult,
  hotelInfoRequestReminded,
  type HotelInfoRequestBulkRefreshRequestInput,
  type HotelInfoRequestBulkRefreshResult,
  type HotelInfoRequestReminded,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { HOTEL_INFO_REQUESTS_QUERY_KEY } from "./use-hotel-info-requests";

/*
 * Refresh and reminders, the staff side (Slice 14, D-201): bulk refresh requests from the Hotels list
 * (`hotels.info_requests.create`) and a reminder by hand from TW-99 (`…update`). Each success refreshes
 * every request read. The bulk answer carries each link once, so the mutation keeps no answer once the
 * sheet that shows it lets go (`gcTime: 0`).
 */

/**
 * Create a refresh request for each hotel (`POST /hotels-admin/info-requests/bulk`, at most 25): one line
 * per hotel, `created` with its link (shown once) and its email's outcome, or `skipped` with why
 * (`live_request` naming the request that holds it, `unknown_hotel`, `failed`).
 *
 * @example
 * const bulk = useBulkRefreshHotelInfoRequests();
 * bulk.mutate({ hotelIds, emailIt: true }, { onSuccess: ({ items }) => show(items) });
 */
export function useBulkRefreshHotelInfoRequests() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<
    HotelInfoRequestBulkRefreshResult,
    Error,
    HotelInfoRequestBulkRefreshRequestInput
  >({
    mutationFn: (body) =>
      api.request("/hotels-admin/info-requests/bulk", {
        method: "POST",
        body,
        schema: hotelInfoRequestBulkRefreshResult,
      }),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: HOTEL_INFO_REQUESTS_QUERY_KEY }),
    gcTime: 0,
  });
}

/**
 * Email the hotel a reminder now (`POST /hotels-admin/info-requests/:id/remind`): no link, just the date
 * it was sent and until when it works. 409 when the hotel is not filling the form in, the link expired,
 * or a reminder went in the last day; 400 without a recipient email.
 *
 * @example
 * const remind = useRemindHotelInfoRequest();
 * remind.mutate(requestId, { onSuccess: ({ email }) => toast(email) });
 */
export function useRemindHotelInfoRequest() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<HotelInfoRequestReminded, Error, string>({
    mutationFn: (requestId) =>
      api.request(`/hotels-admin/info-requests/${encodeURIComponent(requestId)}/remind`, {
        method: "POST",
        schema: hotelInfoRequestReminded,
      }),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: HOTEL_INFO_REQUESTS_QUERY_KEY }),
  });
}
