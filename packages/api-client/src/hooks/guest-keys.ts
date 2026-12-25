import { useQueryClient } from "@tanstack/react-query";

import { WEDDINGS_PATH, WEDDINGS_QUERY_KEY } from "./wedding-keys";

/* Where the guests of the weddings stand, and what is read of them hangs under. */

export const GUESTS_PATH = "/guests-admin/guests";
export const GUESTS_QUERY_KEY = ["guests-admin", "guests"] as const;

/** Everything read about one wedding's households hangs under this. */
export const householdsKey = (projectId: string) =>
  [...WEDDINGS_QUERY_KEY, projectId, "households"] as const;

export const householdsPath = (projectId: string) => `${WEDDINGS_PATH}/${projectId}/households`;
export const weddingGuestsPath = (projectId: string) => `${WEDDINGS_PATH}/${projectId}/guests`;

/** After any write, a refused one too: the lists and their counts, and the wedding's households. */
export function useReadGuestsAgain(projectId: string): () => void {
  const queryClient = useQueryClient();
  return () => {
    for (const queryKey of [householdsKey(projectId), GUESTS_QUERY_KEY]) {
      void queryClient.invalidateQueries({ queryKey });
    }
  };
}
