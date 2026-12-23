import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  budgetLineHistory,
  budgetLineInternalView,
  budgetProposalList,
  type BudgetFromProposalRequest,
  type BudgetLineHistory,
  type BudgetLineInternalView,
  type BudgetProposalList,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { budgetKey, budgetPath } from "./use-budget";

/*
 * What stands behind the lines of a budget (TW-37, D-323): how one came to its amount, and the hotels'
 * proposals that can become lines.
 */

/** Each time the family was asked about one line, with their answers, and what Finance corrected since. */
export function useBudgetLineHistory(projectId: string, lineId: string) {
  const api = useApiClient();
  return useQuery<BudgetLineHistory>({
    queryKey: [...budgetKey(projectId), lineId, "history"],
    queryFn: ({ signal }) =>
      api.get(`${budgetPath(projectId)}/lines/${lineId}/history`, budgetLineHistory, signal),
  });
}

/** The proposals the family accepted that the budget does not have yet, for someone who may add a line. */
export function useBudgetProposals(
  projectId: string,
  { enabled = true }: { readonly enabled?: boolean } = {},
) {
  const api = useApiClient();
  return useQuery<BudgetProposalList>({
    queryKey: [...budgetKey(projectId), "proposals"],
    queryFn: ({ signal }) =>
      api.get(`${budgetPath(projectId)}/proposals`, budgetProposalList, signal),
    enabled,
  });
}

/**
 * Put an accepted proposal on the budget: one line, approved at the price the family accepted.
 *
 *   const add = useAddBudgetProposal(wedding.id);
 *   add.mutate({ proposalId: proposal.id, categoryId });
 */
export function useAddBudgetProposal(projectId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<BudgetLineInternalView, Error, BudgetFromProposalRequest>({
    mutationFn: (body) =>
      api.request(`${budgetPath(projectId)}/proposals`, {
        method: "POST",
        body,
        schema: budgetLineInternalView,
      }),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: budgetKey(projectId) }),
  });
}
