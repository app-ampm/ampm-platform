import { useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { welcomePutAway, type MeResponse, type WelcomePutAway } from "@ampm/core";

import { useApiClient } from "../provider";
import { ME_QUERY_KEY } from "./use-me";

/** `/me` alone: the notices and the consent have keys that begin with the same word. */
const ME_ALONE = { queryKey: ME_QUERY_KEY, exact: true } as const;

/** Shows the welcome on what the pages have read of the person, or takes it off. */
export function showWelcome(queries: QueryClient, isThere: boolean): void {
  queries.setQueryData<MeResponse>(ME_QUERY_KEY, (me) => {
    if (!me) return me;
    const { needsWelcome: _, ...others } = me;
    return isThere ? { ...others, needsWelcome: true } : others;
  });
}

/**
 * Puts the welcome of a new colleague away (`POST /me/welcome`, D-476), for good and on every device they use. It goes
 * from the page at once, and is back if AMPM did not hear of it.
 *
 *   const { mutate: putAway } = usePutWelcomeAway();
 *   putAway(undefined, { onError: () => toast.show({ title: "Could not put it away", tone: "danger" }) });
 */
export function usePutWelcomeAway() {
  const api = useApiClient();
  const queries = useQueryClient();
  return useMutation<WelcomePutAway>({
    mutationFn: () => api.request("/me/welcome", { method: "POST", schema: welcomePutAway }),
    onMutate: async () => {
      await queries.cancelQueries(ME_ALONE);
      showWelcome(queries, false);
    },
    onError: () => showWelcome(queries, true),
    onSettled: () => queries.invalidateQueries(ME_ALONE),
  });
}
