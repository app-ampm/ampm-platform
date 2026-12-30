import { useMutation, useQueryClient } from "@tanstack/react-query";
import { savedHotelView, type SavedHotelView } from "@ampm/core";

import { atOnce } from "../at-once";
import { useApiClient } from "../provider";
import { showSaved } from "./use-saved-hotel-ids";
import { SAVED_HOTELS_QUERY_KEY } from "./use-saved-hotels";

/**
 * Save a hotel to the account shortlist (`POST /hotels/:hotelId/save`, 201; saved_hotels=write). The save
 * is idempotent server-side (one row per account+hotel). The hotel reads as saved at once (D-464); the shortlist and
 * the detail's save state are read again once it is answered.
 */
export function useSaveHotel(hotelId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<SavedHotelView, Error, void>({
    mutationFn: () =>
      atOnce(
        queryClient,
        SAVED_HOTELS_QUERY_KEY,
        () => showSaved(queryClient, hotelId, true),
        () => api.request(`/hotels/${hotelId}/save`, { method: "POST", schema: savedHotelView }),
      ),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: SAVED_HOTELS_QUERY_KEY });
    },
  });
}
