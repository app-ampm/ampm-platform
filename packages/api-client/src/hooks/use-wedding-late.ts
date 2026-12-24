import { useQuery } from "@tanstack/react-query";
import { lateWeddingList, weddingLate, type LateWeddingList, type WeddingLate } from "@ampm/core";

import { useApiClient } from "../provider";
import { TASKS_QUERY_KEY } from "./use-tasks";
import { WEDDINGS_PATH } from "./wedding-keys";

/*
 * What is late on the weddings (TW-01, TW-32, AC-29.4, D-340): tasks, payments that have not come, and work with no
 * vendor signed for it. A thing turns late by the day passing, with nobody writing anything, so both are asked for
 * again while they are on screen, and whenever something is written that may have settled one.
 */

export const WEDDING_LATE_REFRESH_MS = 60_000;

/** Under the tasks, whose every write reads it again; payments, vendors and a wedding's status name it themselves. */
export const LATE_QUERY_KEY = [...TASKS_QUERY_KEY, "late"] as const;

/**
 * Every wedding of the reader's with something late, the soonest first.
 *
 *   const late = useLateWeddings({ enabled: hasWeddings }).data?.items ?? [];
 */
export function useLateWeddings({ enabled = true }: { readonly enabled?: boolean } = {}) {
  const api = useApiClient();
  return useQuery<LateWeddingList>({
    queryKey: [...LATE_QUERY_KEY, "everywhere"],
    queryFn: ({ signal }) => api.get("/projects-admin/late", lateWeddingList, signal),
    refetchInterval: WEDDING_LATE_REFRESH_MS,
    enabled,
  });
}

/**
 * What is late on one wedding; a part is null when nothing of it is, or it is not the reader's to know.
 *
 *   const { tasks, payments, vendors } = useWeddingLate(wedding.id).data ?? NOTHING;
 */
export function useWeddingLate(projectId: string) {
  const api = useApiClient();
  return useQuery<WeddingLate>({
    queryKey: [...LATE_QUERY_KEY, projectId],
    queryFn: ({ signal }) => api.get(`${WEDDINGS_PATH}/${projectId}/late`, weddingLate, signal),
    refetchInterval: WEDDING_LATE_REFRESH_MS,
  });
}
