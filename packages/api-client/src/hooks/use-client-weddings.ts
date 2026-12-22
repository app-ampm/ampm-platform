import { useQuery, useQueryClient } from "@tanstack/react-query";
import { clientWeddingList, WEDDINGS_FEATURE, type ClientWeddingList } from "@ampm/core";

import { useApiClient } from "../provider";
import { isFeatureOn } from "../staff-access";
import { ME_QUERY_KEY, useMe } from "./use-me";

/** Not under the team's key: the two are never the same person's. */
export const CLIENT_WEDDINGS_QUERY_KEY = ["projects", "weddings"] as const;

/**
 * The signed-in client's own weddings (`GET /projects/weddings`, D-307): where each stands and what AMPM
 * left them while one is on hold. Asks nothing while weddings are switched off, or of someone on none.
 *
 *   const held = useClientWeddings().data?.items.filter(({ status }) => status === "on_hold");
 */
export function useClientWeddings() {
  const api = useApiClient();
  const me = useMe().data;
  const enabled =
    me?.principal.type === "client" &&
    isFeatureOn(me, WEDDINGS_FEATURE) &&
    me.entitlements.modules.includes("wedding_workspace");
  return useQuery<ClientWeddingList>({
    queryKey: CLIENT_WEDDINGS_QUERY_KEY,
    queryFn: ({ signal }) => api.get("/projects/weddings", clientWeddingList, signal),
    enabled,
  });
}

/**
 * Reads again what the client may do and where their weddings stand, after the server refused a change
 * because a wedding was put on hold or closed since the page opened.
 *
 *   const refresh = useRefreshOwnAccess();
 */
export function useRefreshOwnAccess(): () => void {
  const queryClient = useQueryClient();
  return () => {
    for (const queryKey of [ME_QUERY_KEY, CLIENT_WEDDINGS_QUERY_KEY]) {
      void queryClient.invalidateQueries({ queryKey });
    }
  };
}
