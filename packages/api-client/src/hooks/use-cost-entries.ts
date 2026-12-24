import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  costEntryList,
  type CostEntryCreateRequest,
  type CostEntryList,
  type CostEntryUpdateRequest,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { budgetKey, budgetPath } from "./use-budget";

/*
 * What AMPM spent on one line of a wedding's budget (TW-37, D-324), for those who may know what it costs. Every
 * write answers with the line's costs as it left them, and the budget is read again for its totals.
 */

const costsPath = (projectId: string, lineId: string) =>
  `${budgetPath(projectId)}/lines/${lineId}/cost-entries`;
const costsKey = (projectId: string, lineId: string) =>
  [...budgetKey(projectId), lineId, "cost-entries"] as const;

/** One line's costs, the newest first, and what they come to. */
export function useCostEntries(
  projectId: string,
  lineId: string,
  { enabled = true }: { readonly enabled?: boolean } = {},
) {
  const api = useApiClient();
  return useQuery<CostEntryList>({
    queryKey: costsKey(projectId, lineId),
    queryFn: ({ signal }) => api.get(costsPath(projectId, lineId), costEntryList, signal),
    enabled,
  });
}

interface CostWrite {
  readonly method: "POST" | "PATCH" | "DELETE";
  /** What follows the line's costs in the address. */
  readonly path?: string;
  readonly body?: object;
}

function useCostWrite<T>(projectId: string, lineId: string, write: (given: T) => CostWrite) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<CostEntryList, Error, T>({
    mutationFn: (given) => {
      const { path = "", ...rest } = write(given);
      return api.request(`${costsPath(projectId, lineId)}${path}`, {
        ...rest,
        schema: costEntryList,
      });
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: budgetKey(projectId) }),
  });
}

/**
 * Write down something that was spent on a line.
 *
 *   const add = useAddCostEntry(wedding.id, line.id);
 *   add.mutate({ description: "Advance to the florist", amount, incurredAt: "2027-01-10" });
 */
export function useAddCostEntry(projectId: string, lineId: string) {
  return useCostWrite<CostEntryCreateRequest>(projectId, lineId, (body) => ({
    method: "POST",
    body,
  }));
}

/** Put one right: Finance and the Super Admin only. */
export function useCorrectCostEntry(projectId: string, lineId: string) {
  return useCostWrite<{ readonly id: string; readonly body: CostEntryUpdateRequest }>(
    projectId,
    lineId,
    ({ id, body }) => ({ method: "PATCH", path: `/${id}`, body }),
  );
}

/** Take one off that was written by mistake, by its id: Finance and the Super Admin only. */
export function useRemoveCostEntry(projectId: string, lineId: string) {
  return useCostWrite<string>(projectId, lineId, (id) => ({ method: "DELETE", path: `/${id}` }));
}
