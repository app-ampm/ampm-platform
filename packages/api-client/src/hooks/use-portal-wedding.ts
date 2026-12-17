import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  weddingDetailsView,
  type WeddingDetailsRequest,
  type WeddingDetailsView,
} from "@ampm/core";

import { useApiClient } from "../provider";

export const PORTAL_WEDDING_QUERY_KEY = ["crm", "portal", "wedding"] as const;

/**
 * The client's own wedding details (`GET /crm/portal/wedding`, CP-11 "Your wedding", D-218): filled
 * from their enquiry until they confirm them; `confirmedAt` says whether they have.
 *
 * @example
 * const wedding = useWeddingDetails();
 * const needsStep = wedding.data?.confirmedAt === null;
 */
export function useWeddingDetails() {
  const api = useApiClient();
  return useQuery<WeddingDetailsView>({
    queryKey: PORTAL_WEDDING_QUERY_KEY,
    queryFn: ({ signal }) => api.get("/crm/portal/wedding", weddingDetailsView, signal),
  });
}

/** Confirm the wedding details (`PUT /crm/portal/wedding`); the answer replaces the cached details. */
export function useConfirmWedding() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<WeddingDetailsView, Error, WeddingDetailsRequest>({
    mutationFn: (body) =>
      api.request("/crm/portal/wedding", { method: "PUT", body, schema: weddingDetailsView }),
    onSuccess: (details) => {
      queryClient.setQueryData(PORTAL_WEDDING_QUERY_KEY, details);
    },
  });
}
