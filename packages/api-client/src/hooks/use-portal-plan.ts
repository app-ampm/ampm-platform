import { useCallback } from "react";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { portalPaymentList, portalPlan, type PortalPaymentList, type PortalPlan } from "@ampm/core";

import { useApiClient } from "../provider";
import { ME_QUERY_KEY } from "./use-me";

// The "Your wedding" step comes before a plan is bought (D-218): its hooks ship with the plan's.
export * from "./use-portal-wedding";

/** The client's own plan and receipts; a completed payment invalidates both (D-217). */
export const PORTAL_PLAN_QUERY_KEY = ["crm", "portal", "plan"] as const;
export const PORTAL_PAYMENTS_QUERY_KEY = ["crm", "portal", "payments"] as const;

/**
 * The client's own plan (`GET /crm/portal/plan`, CP-01 and CP-11): the term covering today, a renewal
 * waiting to start, and whether to offer Renew.
 *
 * @example
 * const plan = usePortalPlan();
 * if (plan.data?.renewable) showRenew();
 */
export function usePortalPlan({ enabled = true }: { readonly enabled?: boolean } = {}) {
  const api = useApiClient();
  return useQuery<PortalPlan>({
    queryKey: PORTAL_PLAN_QUERY_KEY,
    queryFn: ({ signal }) => api.get("/crm/portal/plan", portalPlan, signal),
    enabled,
  });
}

/** The client's own receipts, newest first (`GET /crm/portal/payments`, CP-11). */
export function usePortalPayments() {
  const api = useApiClient();
  return useQuery<PortalPaymentList>({
    queryKey: PORTAL_PAYMENTS_QUERY_KEY,
    queryFn: ({ signal }) => api.get("/crm/portal/payments", portalPaymentList, signal),
  });
}

/**
 * Reads what a payment changes again: `/me` (the entitlements), the client's plan and their receipts.
 *
 * @example
 * const refresh = useRefreshPortalPlan();
 * closedWithoutResult(() => refresh());
 */
export function useRefreshPortalPlan(): () => void {
  const queryClient = useQueryClient();
  return useCallback(() => {
    for (const queryKey of [ME_QUERY_KEY, PORTAL_PLAN_QUERY_KEY, PORTAL_PAYMENTS_QUERY_KEY]) {
      void queryClient.invalidateQueries({ queryKey });
    }
  }, [queryClient]);
}
