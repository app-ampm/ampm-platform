import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { guestLink, guestLinkPage, type GuestLink } from "@ampm/core";

import { useApiClient } from "../provider";
import { WEDDINGS_PATH, WEDDINGS_QUERY_KEY } from "./wedding-keys";

/* The links guests answer from, as the team hands them out (TW-54, D-364). A household has one at a time. */

const pathOf = (projectId: string): string => `${WEDDINGS_PATH}/${projectId}/guest-links`;
const keyOf = (projectId: string) => [...WEDDINGS_QUERY_KEY, projectId, "guest-links"] as const;

/**
 * The link a household has now, one past its last day too; null while it has none that was not stopped.
 *
 *   const link = useHouseholdLink(projectId, household.id).data;
 */
export function useHouseholdLink(projectId: string, householdId: string) {
  const api = useApiClient();
  return useQuery<GuestLink | null>({
    queryKey: [...keyOf(projectId), "household", householdId],
    queryFn: async ({ signal }) => {
      const path = `${pathOf(projectId)}?householdId=${householdId}`;
      const { items } = await api.get(path, guestLinkPage, signal);
      return items.find(({ state }) => state !== "stopped") ?? null;
    },
  });
}

/** A new link for a household: its first, or one in place of the link it has, which stops. */
export function useMakeHouseholdLink(projectId: string, householdId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<GuestLink, Error, Pick<GuestLink, "id"> | null>({
    mutationFn: (now) => {
      const sent = now
        ? { path: `/${now.id}/replace`, body: {} }
        : { path: "", body: { scope: "household", householdId } };
      const { path, body } = sent;
      return api.request(`${pathOf(projectId)}${path}`, {
        method: "POST",
        body,
        schema: guestLink,
      });
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: keyOf(projectId) }),
  });
}
