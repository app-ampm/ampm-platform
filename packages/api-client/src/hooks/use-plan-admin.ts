import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  planAdminList,
  planAdminView,
  type PlanAdminList,
  type PlanAdminView,
  type PlanCreateRequest,
  type PlanUpdateRequest,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { PLANS_QUERY_KEY } from "./use-plans";

// The public catalogue hook shares this module's barrel line in index.ts.
export * from "./use-plans";

export const PLAN_ADMIN_QUERY_KEY = ["crm", "admin", "plans"] as const;

/** The two status moves TW-92 offers: put a plan on sale, or stop selling it. */
export type PlanStatusMove = "publish" | "retire";

/**
 * Every plan with all its fields and how many running subscriptions hold it (TW-92,
 * `GET /crm/admin/plans`, `crm.plans.read`: Super Admin, Sales and Finance).
 *
 *   const { data } = usePlanAdminList();
 */
export function usePlanAdminList() {
  const api = useApiClient();
  return useQuery<PlanAdminList>({
    queryKey: PLAN_ADMIN_QUERY_KEY,
    queryFn: ({ signal }) => api.get("/crm/admin/plans", planAdminList, signal),
  });
}

/** After any plan write: the admin list and the public catalogue (PUB-07, CP-11) both refresh. */
function usePlanWriteDone() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: PLAN_ADMIN_QUERY_KEY });
    void queryClient.invalidateQueries({ queryKey: PLANS_QUERY_KEY });
  };
}

/** Create a plan as a draft (`POST /crm/admin/plans`, `crm.plans.create`, Super Admin). */
export function useCreatePlan() {
  const api = useApiClient();
  const done = usePlanWriteDone();
  return useMutation<PlanAdminView, Error, PlanCreateRequest>({
    mutationFn: (body) =>
      api.request("/crm/admin/plans", { method: "POST", body, schema: planAdminView }),
    onSuccess: done,
  });
}

/** Edit a plan's fields or modules (`PATCH /crm/admin/plans/:id`, `crm.plans.update`). */
export function useUpdatePlan() {
  const api = useApiClient();
  const done = usePlanWriteDone();
  return useMutation<PlanAdminView, Error, { id: string; body: PlanUpdateRequest }>({
    mutationFn: ({ id, body }) =>
      api.request(`/crm/admin/plans/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body,
        schema: planAdminView,
      }),
    onSuccess: done,
  });
}

/**
 * Publish or retire a plan (`POST /crm/admin/plans/:id/publish|retire`). A publish the plan is not
 * ready for comes back as a conflict naming what it lacks.
 */
export function usePlanStatusMove() {
  const api = useApiClient();
  const done = usePlanWriteDone();
  return useMutation<PlanAdminView, Error, { id: string; move: PlanStatusMove }>({
    mutationFn: ({ id, move }) =>
      api.request(`/crm/admin/plans/${encodeURIComponent(id)}/${move}`, {
        method: "POST",
        body: {},
        schema: planAdminView,
      }),
    onSuccess: done,
  });
}
