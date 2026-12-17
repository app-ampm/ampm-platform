import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  subscriptionHistory,
  subscriptionView,
  type SubscriptionExtendRequest,
  type SubscriptionHistory,
  type SubscriptionView,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { ACCOUNTS_QUERY_KEY } from "./use-accounts";
import { SUBSCRIPTION_REPORT_QUERY_KEY } from "./use-subscription-report";
import { SUBSCRIPTIONS_QUERY_KEY } from "./use-subscriptions";

/*
 * One subscription for staff (TW-14, W3 slice 3c, D-216): the record, its history, the status moves
 * (suspend and resume by SA and FA, cancel by SA and SM, D-214) and the Super Admin's extension. Every
 * change refreshes the subscriptions, the accounts (a move can change what the client may open) and
 * the subscription report.
 */

/** One subscription (`GET /crm/subscriptions/:id`). */
export function useSubscription(subscriptionId: string) {
  const api = useApiClient();
  return useQuery<SubscriptionView>({
    queryKey: [...SUBSCRIPTIONS_QUERY_KEY, subscriptionId],
    queryFn: ({ signal }) =>
      api.get(`/crm/subscriptions/${subscriptionId}`, subscriptionView, signal),
  });
}

/** Its history, newest first (`GET /crm/subscriptions/:id/history`). */
export function useSubscriptionHistory(subscriptionId: string) {
  const api = useApiClient();
  return useQuery<SubscriptionHistory>({
    queryKey: [...SUBSCRIPTIONS_QUERY_KEY, subscriptionId, "history"],
    queryFn: ({ signal }) =>
      api.get(`/crm/subscriptions/${subscriptionId}/history`, subscriptionHistory, signal),
  });
}

/** A staff move of the status; suspend and cancel carry a reason. */
export type SubscriptionMove =
  { readonly verb: "suspend" | "cancel"; readonly reason: string } | { readonly verb: "resume" };

/** The extension: whole days and a reason (SA). */
export type SubscriptionExtension = { readonly verb: "extend" } & SubscriptionExtendRequest;

function bodyOf(change: SubscriptionMove | SubscriptionExtension): Record<string, unknown> {
  if (change.verb === "extend") return { days: change.days, reason: change.reason };
  return change.verb === "resume" ? {} : { reason: change.reason };
}

/**
 * Suspend, resume, cancel or extend one subscription (`POST /crm/subscriptions/:id/<verb>`).
 *
 * @example
 * const change = useChangeSubscription(id);
 * change.mutate({ verb: "suspend", reason: "Cheque bounced" });
 */
export function useChangeSubscription(subscriptionId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<SubscriptionView, Error, SubscriptionMove | SubscriptionExtension>({
    mutationFn: (change) =>
      api.request(`/crm/subscriptions/${subscriptionId}/${change.verb}`, {
        method: "POST",
        body: bodyOf(change),
        schema: subscriptionView,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: SUBSCRIPTIONS_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: ACCOUNTS_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: SUBSCRIPTION_REPORT_QUERY_KEY });
    },
  });
}
