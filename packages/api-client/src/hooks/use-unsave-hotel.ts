import { useMutation, useQueryClient } from "@tanstack/react-query";
import { savedHotelRemovedResponse, type SavedHotelRemovedResponse } from "@ampm/core";

import { atOnce } from "../at-once";
import { useApiClient } from "../provider";
import { showSaved } from "./use-saved-hotel-ids";
import { SAVED_HOTELS_QUERY_KEY } from "./use-saved-hotels";

/**
 * Remove a hotel from the account shortlist (`DELETE /hotels/:hotelId/save`; saved_hotels=write). The
 * removal is idempotent server-side. The hotel leaves the shortlist on screen at once (D-464), which is read again
 * once it is answered.
 */
export function useUnsaveHotel(hotelId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<SavedHotelRemovedResponse, Error, void>({
    mutationFn: () =>
      atOnce(
        queryClient,
        SAVED_HOTELS_QUERY_KEY,
        () => showSaved(queryClient, hotelId, false),
        () =>
          api.request(`/hotels/${hotelId}/save`, {
            method: "DELETE",
            schema: savedHotelRemovedResponse,
          }),
      ),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: SAVED_HOTELS_QUERY_KEY });
    },
  });
}
