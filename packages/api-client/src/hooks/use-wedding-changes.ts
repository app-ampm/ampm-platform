import { useQuery } from "@tanstack/react-query";
import { weddingChangeList, type WeddingChangeList } from "@ampm/core";

import { useApiClient } from "../provider";
import { TASKS_QUERY_KEY } from "./use-tasks";
import { WEDDINGS_PATH } from "./wedding-keys";

/*
 * The large changes of a wedding that somebody has still to look at (TW-32, TW-36, D-327). Each is given out as
 * tasks, so it hangs under them: it is read again whenever a task is written, and whenever something is changed
 * that may have given some out.
 */

/** The tasks of a change are given out a moment after it, by a job of their own. */
export const WEDDING_CHANGES_REFRESH_MS = 60_000;

export const weddingChangesKey = (projectId: string) =>
  [...TASKS_QUERY_KEY, "changes", projectId] as const;

/**
 * What changed, who made it and who has still to look; those of money only for a reader of the whole budget.
 *
 *   const changes = useWeddingChanges(wedding.id).data?.items ?? [];
 */
export function useWeddingChanges(projectId: string) {
  const api = useApiClient();
  return useQuery<WeddingChangeList>({
    queryKey: weddingChangesKey(projectId),
    queryFn: ({ signal }) =>
      api.get(`${WEDDINGS_PATH}/${projectId}/changes`, weddingChangeList, signal),
    refetchInterval: WEDDING_CHANGES_REFRESH_MS,
  });
}
