import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  documentLinkView,
  familyMilestonePage,
  familyPayments,
  type DocumentLinkView,
  type FamilyMilestonePage,
  type FamilyPayments,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { CLIENT_WEDDINGS_QUERY_KEY } from "./use-client-weddings";

/*
 * What a family pays for its wedding (CP-25, D-325): each part, the invoice once AMPM has sent it, and what they
 * paid. It hangs under their weddings, so reading those again reads this too.
 */

const paymentsKey = [...CLIENT_WEDDINGS_QUERY_KEY, "payments"] as const;
const milestonePath = (milestoneId: string) => `/projects/payment-milestones/${milestoneId}`;

/** Every part of one of their weddings, the soonest due first. */
export function useClientPayments(
  projectId: string,
  { enabled = true }: { readonly enabled?: boolean } = {},
) {
  const api = useApiClient();
  return useQuery<FamilyPayments>({
    queryKey: [...paymentsKey, projectId],
    queryFn: ({ signal }) =>
      api.get(`/projects/weddings/${projectId}/payments`, familyPayments, signal),
    enabled,
  });
}

/**
 * One part, by itself, with the wedding it is of: what a notice opens.
 *
 *   const page = useClientMilestone(milestoneId);
 */
export function useClientMilestone(milestoneId: string) {
  const api = useApiClient();
  return useQuery<FamilyMilestonePage>({
    queryKey: [...paymentsKey, "milestone", milestoneId],
    queryFn: ({ signal }) => api.get(milestonePath(milestoneId), familyMilestonePage, signal),
  });
}

/**
 * Tell AMPM that they paid it by bank transfer (D-326). It moves no money: Finance looks for it, and writes it down.
 *
 *   const said = useSayPaid(milestone.id);
 *   said.mutate();
 */
export function useSayPaid(milestoneId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<FamilyMilestonePage, Error, void>({
    mutationFn: () => {
      const path = `${milestonePath(milestoneId)}/said-paid`;
      return api.request(path, { method: "POST", schema: familyMilestonePage });
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: paymentsKey }),
  });
}

/** Mint a 15-minute link to the PDF of its invoice: once per press, since every link is written down. */
export function useClientInvoiceLink(milestoneId: string) {
  const api = useApiClient();
  return useMutation<DocumentLinkView, Error, void>({
    mutationFn: async () => {
      const path = `${milestonePath(milestoneId)}/invoice/link`;
      const link = await api.request(path, { method: "POST", schema: documentLinkView });
      return { ...link, url: api.mediaUrl(link.url) ?? link.url };
    },
  });
}
