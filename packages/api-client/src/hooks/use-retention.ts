import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  retentionProposals,
  retentionResult,
  type RetentionApproval,
  type RetentionKeep,
  type RetentionProposals,
  type RetentionResult,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { GUESTS_QUERY_KEY } from "./guest-keys";
import { LEADS_QUERY_KEY } from "./use-leads";
import { WEDDINGS_QUERY_KEY } from "./wedding-keys";

/*
 * What AMPM kept long enough, and what a Super Admin says to it (AC-15.8, AC-27.3, D-395). Nothing goes without a yes.
 */

const RETENTION_PATH = "/admin/retention";
const RETENTION_QUERY_KEY = ["admin", "retention"] as const;

/**
 * Those that wait for an answer, the soonest day first, and how long each kind is kept.
 *
 *   const { data } = useRetentionProposals();
 */
export function useRetentionProposals() {
  const api = useApiClient();
  return useQuery<RetentionProposals>({
    queryKey: RETENTION_QUERY_KEY,
    queryFn: ({ signal }) => api.get(RETENTION_PATH, retentionProposals, signal),
    gcTime: 0,
  });
}

/**
 * Say yes: they are deleted for good. Whatever was read of a wedding or a lead may have shown them, so all of it is read
 * again.
 *
 *   approve.mutate({ ids });
 */
export function useApproveRetention() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<RetentionResult, Error, RetentionApproval>({
    mutationFn: (body) =>
      api.request(`${RETENTION_PATH}/approve`, { method: "POST", body, schema: retentionResult }),
    onSettled: () => {
      const shown = [RETENTION_QUERY_KEY, GUESTS_QUERY_KEY, WEDDINGS_QUERY_KEY, LEADS_QUERY_KEY];
      for (const queryKey of shown) void queryClient.invalidateQueries({ queryKey });
    },
  });
}

/**
 * Keep them so many days more, for a reason.
 *
 *   keep.mutate({ ids, days: 90, reason });
 */
export function useKeepLonger() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<RetentionResult, Error, RetentionKeep>({
    mutationFn: (body) =>
      api.request(`${RETENTION_PATH}/keep`, { method: "POST", body, schema: retentionResult }),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: RETENTION_QUERY_KEY }),
  });
}
