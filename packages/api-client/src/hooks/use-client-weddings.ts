import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  clientWeddingDetail,
  clientWeddingList,
  WEDDINGS_FEATURE,
  type ClientWeddingDetail,
  type ClientWeddingList,
  type MeResponse,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { isFeatureOn } from "../staff-access";
import { ME_QUERY_KEY, useMe } from "./use-me";

/** Not under the team's key: the two are never the same person's. */
export const CLIENT_WEDDINGS_QUERY_KEY = ["projects", "weddings"] as const;

const canReadWeddings = (me: MeResponse): boolean =>
  isFeatureOn(me, WEDDINGS_FEATURE) && me.entitlements.modules.includes("wedding_workspace");

/**
 * Whether the signed-in client is on a wedding AMPM plans, with weddings switched on (D-315): it opens
 * their Wedding tab and makes their home the wedding's.
 *
 * @example
 * const isOpen = hasOwnWedding(useMe().data);
 */
export function hasOwnWedding(me: MeResponse | undefined): boolean {
  return me?.principal.type === "client" && canReadWeddings(me);
}

/**
 * Whether the signed-in person is a demo prospect, who may look around the sample wedding (D-316). It opens
 * the same pages as a family's own, to read and nothing more.
 *
 * @example
 * const isSample = hasSampleWedding(useMe().data);
 */
export function hasSampleWedding(me: MeResponse | undefined): boolean {
  return me?.principal.type === "demo" && canReadWeddings(me);
}

/**
 * The signed-in client's own weddings (`GET /projects/weddings`, D-307): where each stands and what AMPM
 * left them while one is on hold; for a demo prospect, the sample one. Asks nothing while weddings are
 * switched off, or of someone on none.
 *
 *   const held = useClientWeddings().data?.items.filter(({ status }) => status === "on_hold");
 */
export function useClientWeddings() {
  const api = useApiClient();
  const me = useMe().data;
  const enabled = hasOwnWedding(me) || hasSampleWedding(me);
  return useQuery<ClientWeddingList>({
    queryKey: CLIENT_WEDDINGS_QUERY_KEY,
    queryFn: ({ signal }) => api.get("/projects/weddings", clientWeddingList, signal),
    enabled,
  });
}

/**
 * One of the client's weddings in full (`GET /projects/weddings/{id}`, CP-21): its hotels, the family's
 * people and who at AMPM works on it.
 *
 *   const team = useClientWedding(wedding.id).data?.team;
 */
export function useClientWedding(projectId: string) {
  const api = useApiClient();
  return useQuery<ClientWeddingDetail>({
    queryKey: [...CLIENT_WEDDINGS_QUERY_KEY, projectId],
    queryFn: ({ signal }) =>
      api.get(`/projects/weddings/${projectId}`, clientWeddingDetail, signal),
    // A form asks before its wedding is chosen.
    enabled: projectId !== "",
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
