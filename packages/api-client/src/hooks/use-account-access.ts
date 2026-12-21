import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  accountStandingView,
  type AccountStandingView,
  type AccountSuspendRequest,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { ACCOUNTS_QUERY_KEY, accountQueryKey } from "./use-accounts";

/*
 * Pausing a client's account and opening it again (D-215, D-267), for the Super Admin and Finance. Every
 * answer is the account's standing alone: Finance may not read the account itself.
 */

/** The query key for where one account stands; under the account's own, so its refreshes reach it. */
export function accountStandingQueryKey(accountId: string) {
  return [...accountQueryKey(accountId), "standing"] as const;
}

/**
 * Where a client account stands (`GET /crm/accounts/:id/standing`): its name and status, and since when
 * and why it is paused. For those who may pause it; pass `enabled: false` for anyone else.
 *
 *   const standing = useAccountStanding(accountId, { enabled: canPause });
 */
export function useAccountStanding(accountId: string, options: { readonly enabled: boolean }) {
  const api = useApiClient();
  return useQuery<AccountStandingView>({
    queryKey: accountStandingQueryKey(accountId),
    queryFn: ({ signal }) =>
      api.get(`/crm/accounts/${accountId}/standing`, accountStandingView, signal),
    enabled: options.enabled && accountId !== "",
  });
}

/** A change of whether a client's people can sign in; pausing carries its reason. */
export type AccountAccessChange =
  ({ readonly verb: "suspend" } & AccountSuspendRequest) | { readonly verb: "reinstate" };

/**
 * Pause a client's account, or open it again (`POST /crm/accounts/:id/suspend` and `/reinstate`). The
 * account, the list and its standing are read again after either.
 *
 * @example
 * const change = useChangeAccountAccess(accountId);
 * change.mutate({ verb: "suspend", reason: "Cheque bounced" });
 */
export function useChangeAccountAccess(accountId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<AccountStandingView, Error, AccountAccessChange>({
    mutationFn: ({ verb, ...body }) =>
      api.request(`/crm/accounts/${accountId}/${verb}`, {
        method: "POST",
        body,
        schema: accountStandingView,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ACCOUNTS_QUERY_KEY }),
  });
}
