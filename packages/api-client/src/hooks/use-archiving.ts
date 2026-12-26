import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  pastWeddings,
  WEDDING_DAY_FEATURE,
  WEDDINGS_FEATURE,
  weddingArchiving,
  type PastWeddings,
  type WeddingArchiving,
} from "@ampm/core";

import { isFeatureOn } from "../features";
import { useApiClient } from "../provider";
import { useMe } from "./use-me";
import { archivingKey, closingListKey, WEDDINGS_PATH } from "./wedding-keys";

/* What becomes of a closed wedding once its family has read it to the end (TW-45, AC-15.7, D-429). */

/** Asking to archive it, a Super Admin's yes or "not yet", and letting the family read it again. */
export type ArchivingStep =
  | { readonly step: "ask" | "approve" }
  | { readonly step: "refuse" | "read-again"; readonly reason: string };

/** Until when its family reads a closed wedding, and what was asked and answered about archiving it. */
export function useWeddingArchiving(projectId: string) {
  const api = useApiClient();
  return useQuery<WeddingArchiving>({
    queryKey: archivingKey(projectId),
    queryFn: ({ signal }) =>
      api.get(`${WEDDINGS_PATH}/${projectId}/archiving`, weddingArchiving, signal),
  });
}

/**
 * One step of it. A refusal has the page read again: somebody answered meanwhile.
 *
 *   change.mutate({ step: "refuse", reason: "The last bill is still open" });
 */
export function useChangeArchiving(projectId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const queryKey = archivingKey(projectId);
  return useMutation<WeddingArchiving, Error, ArchivingStep>({
    mutationFn: ({ step, ...body }) =>
      api.request(`${WEDDINGS_PATH}/${projectId}/archiving/${step}`, {
        ...{ method: "POST", body, schema: weddingArchiving },
      }),
    onSuccess: (archiving) => {
      queryClient.setQueryData(queryKey, archiving);
      // The list says until when the family reads it.
      void queryClient.invalidateQueries({ queryKey: closingListKey(projectId) });
    },
    onError: () => void queryClient.invalidateQueries({ queryKey }),
  });
}

/** The signed-in client's weddings that are not open to them any more, by name; nothing for anybody else. */
export function usePastWeddings() {
  const api = useApiClient();
  const me = useMe().data;
  const isOn = isFeatureOn(me, WEDDINGS_FEATURE) && isFeatureOn(me, WEDDING_DAY_FEATURE);
  return useQuery<PastWeddings>({
    queryKey: ["projects", "past-weddings"],
    queryFn: ({ signal }) => api.get("/projects/past-weddings", pastWeddings, signal),
    enabled: isOn && me?.principal.type === "client",
  });
}
