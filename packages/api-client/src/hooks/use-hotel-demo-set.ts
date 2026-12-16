import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { hotelDemoSetView, type HotelDemoSetRequest, type HotelDemoSetView } from "@ampm/core";

import { useApiClient } from "../provider";
import { STAFF_HOTELS_QUERY_KEY } from "./use-staff-hotels";

/**
 * Under the staff hotels key, so a profile edit of a hotel's demo flag (which invalidates that key)
 * refreshes the demo set too.
 */
export const HOTEL_DEMO_SET_QUERY_KEY = [...STAFF_HOTELS_QUERY_KEY, "demo-set"] as const;

/**
 * The demo set and its limits (`GET /hotels-admin/demo-set`; TW-21, D-207): the hotels a demo prospect
 * sees and configuration `demo.catalogue`. Pass `enabled: false` until the Demo hotels sheet opens.
 *
 *   const demoSet = useHotelDemoSet({ enabled: open });
 */
export function useHotelDemoSet(options: { readonly enabled?: boolean } = {}) {
  const api = useApiClient();
  return useQuery<HotelDemoSetView>({
    queryKey: HOTEL_DEMO_SET_QUERY_KEY,
    queryFn: ({ signal }) => api.get("/hotels-admin/demo-set", hotelDemoSetView, signal),
    enabled: options.enabled ?? true,
  });
}

/**
 * Replaces the demo set (`PUT /hotels-admin/demo-set`, Hotel team and Super Admin): a hotel left out
 * leaves the demo. A `conflict` error says which limit the set breaks; on success the staff hotel list
 * and the set refresh.
 *
 *   replace.mutate({ hotelIds: chosen });
 */
export function useReplaceHotelDemoSet() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<HotelDemoSetView, Error, HotelDemoSetRequest>({
    mutationFn: (body) =>
      api.request("/hotels-admin/demo-set", { method: "PUT", body, schema: hotelDemoSetView }),
    onSuccess: async (view) => {
      queryClient.setQueryData(HOTEL_DEMO_SET_QUERY_KEY, view);
      await queryClient.invalidateQueries({ queryKey: STAFF_HOTELS_QUERY_KEY });
    },
  });
}
