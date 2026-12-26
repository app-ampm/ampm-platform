import { useMutation, useQueryClient } from "@tanstack/react-query";
import { weddingReadiness, type FunctionBackRequest, type WeddingReadiness } from "@ampm/core";

import { useApiClient } from "../provider";
import { readinessKey, WEDDINGS_PATH, WEDDINGS_QUERY_KEY } from "./wedding-keys";

/** A move of one function on the day: it begins, it is over, or one of the two is taken back, from where and why. */
export type FunctionMove = { readonly functionId: string } & (
  { readonly verb: "go-live" | "finish" } | ({ readonly verb: "take-back" } & FunctionBackRequest)
);

/**
 * Set a function live, end it, or take that back (`POST /projects-admin/weddings/:id/functions/:id/<verb>`, D-419).
 * The answer is how ready every function is now; the rest of the wedding is read again, since it goes live with its
 * first function. A refusal says which check is still open.
 *
 *   const move = useMoveFunction(wedding.id);
 *   move.mutate({ functionId, verb: "take-back", from: "live", reason: "Pressed by mistake" });
 */
export function useMoveFunction(projectId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const queryKey = readinessKey(projectId);
  return useMutation<WeddingReadiness, Error, FunctionMove>({
    mutationFn: ({ functionId, verb, ...body }) =>
      api.request(`${WEDDINGS_PATH}/${projectId}/functions/${functionId}/${verb}`, {
        method: "POST",
        body,
        schema: weddingReadiness,
      }),
    onSuccess: (readiness) => {
      queryClient.setQueryData(queryKey, readiness);
      const isRest = (key: readonly unknown[]) => key.at(-1) !== queryKey.at(-1);
      void queryClient.invalidateQueries({
        queryKey: WEDDINGS_QUERY_KEY,
        predicate: (query) => isRest(query.queryKey),
      });
    },
    onError: () => void queryClient.invalidateQueries({ queryKey }),
  });
}
