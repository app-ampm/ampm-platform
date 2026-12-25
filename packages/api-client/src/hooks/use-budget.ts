import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  budgetLineFinanceView,
  budgetLineInternalView,
  weddingBudget,
  weddingBudgetFinance,
  type BudgetLineCreateInput,
  type BudgetLineFinanceView,
  type BudgetLineInternalView,
  type BudgetLineUpdateInput,
  type WeddingBudget,
  type WeddingBudgetFinance,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { WEDDINGS_PATH, WEDDINGS_QUERY_KEY } from "./wedding-keys";

/*
 * A wedding's budget as its team works it (TW-36, TW-37). It is read in two answers: without what the lines
 * cost AMPM, and with it for those who may know (AC-36.1); a screen asks for the one its reader may have.
 * Every write reads all of it again, a refused one too, since somebody else may have changed the line first.
 */

/** Everything read about one wedding's budget hangs under this, its costs included. */
export const budgetKey = (projectId: string) =>
  [...WEDDINGS_QUERY_KEY, projectId, "budget"] as const;
export const budgetPath = (projectId: string) => `${WEDDINGS_PATH}/${projectId}/budget`;

interface ReadOptions {
  readonly enabled?: boolean;
}

/**
 * The budget line by line, with what it adds up to by category and by function.
 *
 *   const budget = useWeddingBudget(wedding.id, { enabled: canRead });
 */
export function useWeddingBudget(projectId: string, { enabled = true }: ReadOptions = {}) {
  const api = useApiClient();
  return useQuery<WeddingBudget>({
    queryKey: budgetKey(projectId),
    queryFn: ({ signal }) => api.get(budgetPath(projectId), weddingBudget, signal),
    enabled,
  });
}

/** The same with AMPM's costs and margins, for someone who may know them; anyone else is refused. */
export function useWeddingBudgetCosts(projectId: string, { enabled = true }: ReadOptions = {}) {
  const api = useApiClient();
  return useQuery<WeddingBudgetFinance>({
    queryKey: [...budgetKey(projectId), "costs"],
    queryFn: ({ signal }) =>
      api.get(`${budgetPath(projectId)}/costs`, weddingBudgetFinance, signal),
    enabled,
  });
}

/** One line of the budget (TW-37). */
export function useBudgetLine(
  projectId: string,
  lineId: string,
  { enabled = true }: ReadOptions = {},
) {
  const api = useApiClient();
  return useQuery<BudgetLineInternalView>({
    queryKey: [...budgetKey(projectId), lineId],
    queryFn: ({ signal }) =>
      api.get(`${budgetPath(projectId)}/lines/${lineId}`, budgetLineInternalView, signal),
    enabled,
  });
}

/** The same with what it costs AMPM, for someone who may know it. */
export function useBudgetLineCosts(
  projectId: string,
  lineId: string,
  { enabled = true }: ReadOptions = {},
) {
  const api = useApiClient();
  return useQuery<BudgetLineFinanceView>({
    queryKey: [...budgetKey(projectId), lineId, "costs"],
    queryFn: ({ signal }) =>
      api.get(`${budgetPath(projectId)}/lines/${lineId}/costs`, budgetLineFinanceView, signal),
    enabled,
  });
}

/**
 * Add a line: only its category and what it is for must be given. The family sees it once it is shared.
 *
 *   const add = useAddBudgetLine(wedding.id);
 *   add.mutate({ categoryId, title: "Mandap flowers", estimate });
 */
export function useAddBudgetLine(projectId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<BudgetLineInternalView, Error, BudgetLineCreateInput>({
    mutationFn: (body) =>
      api.request(`${budgetPath(projectId)}/lines`, {
        method: "POST",
        body,
        schema: budgetLineInternalView,
      }),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: budgetKey(projectId) }),
  });
}

/** Edit a line: only the fields sent change. What the family approved is not among them. */
export function useUpdateBudgetLine(projectId: string, lineId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<BudgetLineInternalView, Error, BudgetLineUpdateInput>({
    mutationFn: (body) =>
      api.request(`${budgetPath(projectId)}/lines/${lineId}`, {
        method: "PATCH",
        body,
        schema: budgetLineInternalView,
      }),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: budgetKey(projectId) }),
  });
}

/** Take off a line added by mistake, while the family has neither been asked about it nor approved it. */
export function useRemoveBudgetLine(projectId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<WeddingBudget, Error, string>({
    mutationFn: (lineId) =>
      api.request(`${budgetPath(projectId)}/lines/${lineId}`, {
        method: "DELETE",
        schema: weddingBudget,
      }),
    onSuccess: (_, lineId) =>
      queryClient.removeQueries({ queryKey: [...budgetKey(projectId), lineId] }),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: budgetKey(projectId) }),
  });
}
