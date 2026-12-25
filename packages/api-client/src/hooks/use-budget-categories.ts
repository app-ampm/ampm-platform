import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  budgetCategoryList,
  budgetCategoryView,
  type BudgetCategoryCreateRequest,
  type BudgetCategoryList,
  type BudgetCategoryUpdateRequest,
  type BudgetCategoryView,
} from "@ampm/core";

import { useApiClient } from "../provider";
import type { ReferenceChange } from "./use-reference-data";
import { WEDDINGS_QUERY_KEY } from "./wedding-keys";

/*
 * What a wedding's budget is sorted by (TW-93), Finance's and the Super Admin's to change. A category's name
 * shows on every line of it, so a write reads the weddings again too. The routes answer 404 while weddings
 * are off.
 */

const PATH = "/projects-admin/budget-categories";
export const BUDGET_CATEGORIES_QUERY_KEY = ["projects-admin", "budget-categories"] as const;

/** Every category in its order, retired ones included. */
export function useBudgetCategories({ enabled = true }: { readonly enabled?: boolean } = {}) {
  const api = useApiClient();
  return useQuery<BudgetCategoryList>({
    queryKey: BUDGET_CATEGORIES_QUERY_KEY,
    queryFn: ({ signal }) => api.get(PATH, budgetCategoryList, signal),
    enabled,
  });
}

function useRefresh(): () => void {
  const queryClient = useQueryClient();
  return () => {
    for (const queryKey of [BUDGET_CATEGORIES_QUERY_KEY, WEDDINGS_QUERY_KEY]) {
      void queryClient.invalidateQueries({ queryKey });
    }
  };
}

/** Add a category, last in the order; its key comes from the name and never changes. */
export function useCreateBudgetCategory() {
  const api = useApiClient();
  const refresh = useRefresh();
  return useMutation<BudgetCategoryView, Error, BudgetCategoryCreateRequest>({
    mutationFn: (body) => api.request(PATH, { method: "POST", body, schema: budgetCategoryView }),
    onSuccess: refresh,
  });
}

/** Rename a category, move it, or retire it; the lines that have it keep it. */
export function useUpdateBudgetCategory() {
  const api = useApiClient();
  const refresh = useRefresh();
  return useMutation<BudgetCategoryView, Error, ReferenceChange<BudgetCategoryUpdateRequest>>({
    mutationFn: ({ id, body }) =>
      api.request(`${PATH}/${id}`, { method: "PATCH", body, schema: budgetCategoryView }),
    onSuccess: refresh,
  });
}
