import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  approvalReminderResult,
  weddingApprovalStanding,
  type ApprovalReminderResult,
  type WeddingApprovalStanding,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { APPROVALS_QUERY_KEY } from "./approval-keys";

/** Under the approvals' own key, so whatever moves an approval has these counts read again. */
const standingKey = (projectId: string) => [...APPROVALS_QUERY_KEY, "wedding", projectId] as const;
const path = (projectId: string) => `/approvals-admin/weddings/${projectId}`;

/**
 * How one wedding's approvals stand (TW-43, D-318): how many wait, how many are decided and how, and whether
 * the key ones are in.
 *
 *   const { counts, keys } = useWeddingApprovalStanding(wedding.id).data ?? NONE;
 */
export function useWeddingApprovalStanding(
  projectId: string,
  options: { readonly enabled?: boolean } = {},
) {
  const api = useApiClient();
  return useQuery<WeddingApprovalStanding>({
    queryKey: standingKey(projectId),
    queryFn: ({ signal }) => api.get(path(projectId), weddingApprovalStanding, signal),
    enabled: options.enabled ?? true,
  });
}

/**
 * Remind a wedding's family of everything that still waits for them, in one message to each who has
 * something to answer. The server sends it once a day at most.
 *
 *   const remind = useRemindFamily(wedding.id);
 *   remind.mutate(undefined, { onSuccess: ({ reminded }) => … });
 */
export function useRemindFamily(projectId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<ApprovalReminderResult, Error, void>({
    mutationFn: () =>
      api.request(`${path(projectId)}/reminder`, {
        method: "POST",
        schema: approvalReminderResult,
      }),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: APPROVALS_QUERY_KEY }),
  });
}
