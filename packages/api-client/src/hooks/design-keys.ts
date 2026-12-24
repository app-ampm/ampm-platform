import { useQueryClient } from "@tanstack/react-query";
import type { DesignDetail } from "@ampm/core";

import { APPROVALS_QUERY_KEY } from "./approval-keys";
import { WEDDINGS_PATH, WEDDINGS_QUERY_KEY } from "./wedding-keys";

/* Where a wedding's designs and their versions stand, and what is read again after a change (D-336). */

/** Everything read about one wedding's designs hangs under this. */
export const designsKey = (projectId: string) =>
  [...WEDDINGS_QUERY_KEY, projectId, "designs"] as const;
export const designsPath = (projectId: string) => `${WEDDINGS_PATH}/${projectId}/designs`;

/** One design on one wedding. */
export interface DesignOf {
  readonly projectId: string;
  readonly designId: string;
}

export const designKey = ({ projectId, designId }: DesignOf) =>
  [...designsKey(projectId), designId] as const;
export const designPath = ({ projectId, designId }: DesignOf) =>
  `${designsPath(projectId)}/${designId}`;

/** One version of a design. */
export interface DesignVersionOf extends DesignOf {
  readonly versionId: string;
}

export const designVersionPath = ({ versionId, ...of }: DesignVersionOf): string =>
  `${designPath(of)}/versions/${versionId}`;

/** A change answers with the whole design, so its page shows it at once and need not wait to read it again. */
export function useKeepDesign(projectId: string): (design: DesignDetail) => void {
  const queryClient = useQueryClient();
  return (design) =>
    void queryClient.setQueryData(designKey({ projectId, designId: design.id }), design);
}

/** After any write, a refused one too: a design shows on its own page and in the list. */
export function useReadDesignsAgain(projectId: string): () => void {
  const queryClient = useQueryClient();
  return () => void queryClient.invalidateQueries({ queryKey: designsKey(projectId) });
}

/** After a write that can begin or end the question put to the family: the designs, and what it is asked. */
export function useReadSharedDesignsAgain(projectId: string): () => void {
  const queryClient = useQueryClient();
  const readDesignsAgain = useReadDesignsAgain(projectId);
  return () => {
    readDesignsAgain();
    void queryClient.invalidateQueries({ queryKey: APPROVALS_QUERY_KEY });
  };
}
