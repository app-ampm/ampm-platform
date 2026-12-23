import { useQueryClient } from "@tanstack/react-query";

/* Where AMPM's vendors stand, and what is read of each of them hangs under. */

export const VENDORS_PATH = "/vendors-admin/vendors";
export const VENDORS_QUERY_KEY = ["vendors-admin", "vendors"] as const;

/**
 * Reads whatever of the vendors is on screen again. A change to one shows in more than one place: its rating and
 * when it is free are on the list, and its categories in the counts beside them.
 */
export function useReadVendorsAgain(): () => void {
  const queryClient = useQueryClient();
  return () => void queryClient.invalidateQueries({ queryKey: VENDORS_QUERY_KEY });
}
