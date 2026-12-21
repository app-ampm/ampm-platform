import { useMutation, useQueryClient } from "@tanstack/react-query";
import { hotelInfoRequestCorrectionView, type HotelInfoRequestCorrectionView } from "@ampm/core";

import { useApiClient } from "../provider";
import { hotelInfoRequestSubmissionQueryKey } from "./use-hotel-info-requests";

/** A correction to mark done, or to put back to do. */
export interface HotelInfoRequestCorrectionChange {
  readonly correctionId: string;
  readonly isHandled: boolean;
}

/**
 * Mark a correction a hotel sent after its form as done, or put it back to do (`PATCH /hotels-admin/
 * info-requests/:id/corrections/:correctionId`, D-272; SA and HT), then refresh the submission it is
 * listed on. 404 when the request has no such correction.
 *
 * @example
 * const mark = useMarkHotelInfoRequestCorrection(requestId);
 * mark.mutate({ correctionId: correction.id, isHandled: true });
 */
export function useMarkHotelInfoRequestCorrection(requestId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<HotelInfoRequestCorrectionView, Error, HotelInfoRequestCorrectionChange>({
    mutationFn: ({ correctionId, isHandled }) =>
      api.request(`/hotels-admin/info-requests/${requestId}/corrections/${correctionId}`, {
        method: "PATCH",
        body: { isHandled },
        schema: hotelInfoRequestCorrectionView,
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: hotelInfoRequestSubmissionQueryKey(requestId) }),
  });
}
