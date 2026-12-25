import { useQueryClient } from "@tanstack/react-query";

import { LATE_QUERY_KEY } from "./use-wedding-late";
import { WEDDINGS_PATH, WEDDINGS_QUERY_KEY } from "./wedding-keys";

/* Where AMPM's vendors stand, and what is read of each of them, or of a wedding's, hangs under. */

export const VENDORS_PATH = "/vendors-admin/vendors";
export const VENDORS_QUERY_KEY = ["vendors-admin", "vendors"] as const;

/** Everything read about one wedding's vendors hangs under this. */
export const weddingVendorsKey = (projectId: string) =>
  [...WEDDINGS_QUERY_KEY, projectId, "vendors"] as const;

export const weddingVendorsPath = (projectId: string) => `${WEDDINGS_PATH}/${projectId}/vendors`;

/** After any write, a refused one too: the wedding's vendors, the weddings on a vendor's own page, and what is late. */
export function useReadWeddingVendorsAgain(projectId: string): () => void {
  const queryClient = useQueryClient();
  return () => {
    for (const queryKey of [weddingVendorsKey(projectId), VENDORS_QUERY_KEY, LATE_QUERY_KEY]) {
      void queryClient.invalidateQueries({ queryKey });
    }
  };
}

/**
 * Reads whatever of the vendors is on screen again. A change to one shows in more than one place: its rating and
 * when it is free are on the list, and its categories in the counts beside them.
 */
export function useReadVendorsAgain(): () => void {
  const queryClient = useQueryClient();
  return () => void queryClient.invalidateQueries({ queryKey: VENDORS_QUERY_KEY });
}
