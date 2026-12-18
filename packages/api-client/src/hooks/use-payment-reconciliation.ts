import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  reconciliationItemPage,
  reconciliationItemView,
  reconciliationRunResult,
  reconciliationSummary,
  type ReconciliationItemKind,
  type ReconciliationItemStatus,
  type ReconciliationItemView,
  type ReconciliationRunResult,
  type ReconciliationSummary,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { useCursorList, type CursorListResult } from "./use-cursor-list";

/*
 * TW-80 reconciliation (D-239): the gateway's settlements against the payments ledger. Reading needs
 * `crm.payments.read`, resolving and running `crm.payments_inbound.update` (Finance and the Super Admin).
 */

export const RECONCILIATION_QUERY_KEY = ["crm", "reconciliation"] as const;

export interface ReconciliationFilters {
  readonly status?: ReconciliationItemStatus | undefined;
  readonly kind?: ReconciliationItemKind | undefined;
}

function itemsPath(filters: ReconciliationFilters, cursor: string | undefined): string {
  const params = new URLSearchParams({ limit: "50" });
  if (filters.status) params.set("status", filters.status);
  if (filters.kind) params.set("kind", filters.kind);
  if (cursor) params.set("cursor", cursor);
  return `/crm/reconciliation/items?${params.toString()}`;
}

/** Where reconciliation stands (`GET /crm/reconciliation`): open counts, recent lines, the policy. */
export function useReconciliationSummary() {
  const api = useApiClient();
  return useQuery<ReconciliationSummary>({
    queryKey: [...RECONCILIATION_QUERY_KEY, "summary"],
    queryFn: ({ signal }) => api.get("/crm/reconciliation", reconciliationSummary, signal),
  });
}

/**
 * What reconciliation found, oldest first, open unless filtered otherwise.
 *
 * @example const items = useReconciliationItems({ status: "open", kind: "differs" });
 */
export function useReconciliationItems(
  filters: ReconciliationFilters = {},
): CursorListResult<ReconciliationItemView> {
  const api = useApiClient();
  return useCursorList(
    [...RECONCILIATION_QUERY_KEY, "items", filters],
    (cursor, signal) => api.get(itemsPath(filters, cursor), reconciliationItemPage, signal),
    { keepPreviousData: true },
  );
}

/** Resolve an open item with a note; the server audits it and refuses one no longer open (409). */
export function useResolveReconciliationItem() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<ReconciliationItemView, Error, { id: string; note: string }>({
    mutationFn: ({ id, note }) =>
      api.request(`/crm/reconciliation/items/${id}/resolve`, {
        method: "POST",
        body: { note },
        schema: reconciliationItemView,
      }),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: RECONCILIATION_QUERY_KEY });
    },
  });
}

/** Run reconciliation now, as the daily job does. */
export function useRunReconciliation() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<ReconciliationRunResult, Error, void>({
    mutationFn: () =>
      api.request("/crm/reconciliation/run", { method: "POST", schema: reconciliationRunResult }),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: RECONCILIATION_QUERY_KEY });
    },
  });
}
