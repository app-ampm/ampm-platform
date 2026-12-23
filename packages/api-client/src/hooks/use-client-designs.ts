import { useQuery } from "@tanstack/react-query";
import {
  clientDesignDetail,
  clientDesignList,
  type ClientDesignDetail,
  type ClientDesignList,
} from "@ampm/core";

import { useApiClient } from "../provider";
import type { DesignOf, DesignVersionOf } from "./design-keys";
import { CLIENT_WEDDINGS_QUERY_KEY } from "./use-client-weddings";
import { useWeddingOf, type WeddingOf } from "./use-wedding-of";

/*
 * What AMPM designs for a family, as they read it (CP-28, CP-29, D-337): the versions they were shown and what they said
 * of each. Their answer goes to the approval that comes with a design (`useDecideApproval`), which reads these again.
 */

/** Everything a family reads of one wedding's designs hangs under this, and this under their weddings. */
export const clientDesignsKey = (projectId: string) =>
  [...CLIENT_WEDDINGS_QUERY_KEY, projectId, "designs"] as const;
export const clientDesignKey = ({ projectId, designId }: DesignOf) =>
  [...clientDesignsKey(projectId), designId] as const;

const designsPath = (projectId: string) => `/projects/weddings/${projectId}/designs`;
export const clientDesignVersionPath = ({ projectId, designId, versionId }: DesignVersionOf) =>
  `${designsPath(projectId)}/${designId}/versions/${versionId}`;

/** One read for the list and for a page that looks for its wedding. */
function useDesignsQuery() {
  const api = useApiClient();
  return (projectId: string) => ({
    queryKey: clientDesignsKey(projectId),
    queryFn: ({ signal }: { readonly signal: AbortSignal }): Promise<ClientDesignList> =>
      api.get(designsPath(projectId), clientDesignList, signal),
  });
}

/**
 * Every design the family was shown for a wedding, those that wait for them first.
 *
 *   const designs = useClientDesigns(wedding.id).data?.items;
 */
export function useClientDesigns(projectId: string) {
  const queryOf = useDesignsQuery();
  return useQuery<ClientDesignList>({ ...queryOf(projectId), enabled: projectId !== "" });
}

/**
 * Which of the family's weddings a design is for: a message about one names the design alone.
 *
 *   const { projectId } = useWeddingOfDesign(designId, weddings.map(({ id }) => id));
 */
export const useWeddingOfDesign = (designId: string, projectIds: readonly string[]): WeddingOf =>
  useWeddingOf(designId, projectIds, useDesignsQuery());

/** One design with every version they were shown, the newest first, and what they are asked about it. */
export function useClientDesign(of: DesignOf) {
  const api = useApiClient();
  const { projectId, designId } = of;
  return useQuery<ClientDesignDetail>({
    queryKey: clientDesignKey(of),
    queryFn: ({ signal }) =>
      api.get(`${designsPath(projectId)}/${designId}`, clientDesignDetail, signal),
    enabled: projectId !== "",
  });
}
