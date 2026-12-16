import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  hotelIntakeRetentionCandidates,
  hotelIntakeRetentionResult,
  type HotelIntakeRetentionApproval,
  type HotelIntakeRetentionCandidates,
  type HotelIntakeRetentionResult,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { HOTEL_INTAKE_CONTRIBUTORS_QUERY_KEY } from "./use-hotel-intake-contributors";

/*
 * The hotel form's retention clean-ups (Slice 14c, D-201): the candidates as of now and the Super Admin's
 * approval of one category for chosen requests. Nothing is deleted until approved.
 */

export const HOTEL_INTAKE_RETENTION_QUERY_KEY = ["hotel-intake", "retention-candidates"] as const;

/**
 * Every category's candidates as of now (`GET /admin/hotel-intake/retention-candidates`), oldest first.
 *
 *   const { data } = useHotelIntakeRetentionCandidates();
 */
export function useHotelIntakeRetentionCandidates({
  enabled = true,
}: { readonly enabled?: boolean } = {}) {
  const api = useApiClient();
  return useQuery<HotelIntakeRetentionCandidates>({
    queryKey: HOTEL_INTAKE_RETENTION_QUERY_KEY,
    queryFn: ({ signal }) =>
      api.get("/admin/hotel-intake/retention-candidates", hotelIntakeRetentionCandidates, signal),
    enabled,
    gcTime: 0,
  });
}

/**
 * Approve one category's clean-up for chosen requests (`POST …/retention-candidates/approve`): each is
 * applied or, no longer a candidate, skipped. Refreshes the candidates and every contributor search.
 *
 * @example
 * approve.mutate({ category: "traces", requestIds });
 */
export function useApproveHotelIntakeRetention() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<HotelIntakeRetentionResult, Error, HotelIntakeRetentionApproval>({
    mutationFn: (body) =>
      api.request("/admin/hotel-intake/retention-candidates/approve", {
        method: "POST",
        body,
        schema: hotelIntakeRetentionResult,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: HOTEL_INTAKE_RETENTION_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: HOTEL_INTAKE_CONTRIBUTORS_QUERY_KEY });
    },
  });
}
