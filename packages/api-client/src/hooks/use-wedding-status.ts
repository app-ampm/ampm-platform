import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  weddingProjectStaffView,
  type WeddingBackRequest,
  type WeddingHoldInput,
  type WeddingProjectStaffView,
  type WeddingReopenRequest,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { LATE_QUERY_KEY } from "./use-wedding-late";
import { archivingKey, closingListKey, WEDDINGS_PATH, WEDDINGS_QUERY_KEY } from "./wedding-keys";

/**
 * A staff move of where a wedding stands; a hold carries its reason and what the family is told, a step back where from
 * and why (D-419).
 */
export type WeddingMove =
  | {
      readonly verb:
        | "start-planning"
        | "start-approvals"
        | "get-ready"
        | "mark-ready"
        | "go-live"
        | "start-closing"
        | "close"
        | "resume";
    }
  | ({ readonly verb: "hold" } & WeddingHoldInput)
  | ({ readonly verb: "take-back" } & WeddingBackRequest)
  | ({ readonly verb: "reopen" } & WeddingReopenRequest);

/**
 * Start planning a wedding, take it to the family's approvals, on to getting ready, ready and live, take one of the
 * last two back, start closing it (D-426), close it and open it again (D-427), put it on hold or resume it
 * (`POST /projects-admin/weddings/:id/<verb>`, D-307, D-318, D-419). The answer is the wedding as it now stands. One that
 * someone else moved first is refused, and read again, so the page shows where it is.
 *
 *   const move = useMoveWedding(wedding.id);
 *   move.mutate({ verb: "hold", reason: "Waiting for the second payment", clientMessage: null });
 */
export function useMoveWedding(projectId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<WeddingProjectStaffView, Error, WeddingMove>({
    mutationFn: ({ verb, ...body }) =>
      api.request(`${WEDDINGS_PATH}/${projectId}/${verb}`, {
        method: "POST",
        body,
        schema: weddingProjectStaffView,
      }),
    onSuccess: (wedding) => {
      queryClient.setQueryData([...WEDDINGS_QUERY_KEY, projectId], wedding);
      const [list, counts] = [
        [...WEDDINGS_QUERY_KEY, "list"],
        [...WEDDINGS_QUERY_KEY, "counts"],
      ];
      // Nothing is late on a wedding that is on hold (D-340).
      const ofClosing = [closingListKey(projectId), archivingKey(projectId)];
      for (const queryKey of [list, counts, LATE_QUERY_KEY, ...ofClosing]) {
        void queryClient.invalidateQueries({ queryKey });
      }
    },
    onError: () =>
      void queryClient.invalidateQueries({ queryKey: [...WEDDINGS_QUERY_KEY, projectId] }),
  });
}
