import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  clientApproval,
  clientVendorOption,
  clientVendorOptionList,
  clientVendorProposalList,
  clientVendorWork,
  documentLinkView,
  type ClientVendorOptionList,
  type ClientVendorProposalList,
  type ClientVendorWork,
  type DocumentLinkView,
  type VendorDecisionInput,
  type VendorNoneRequest,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { CLIENT_APPROVALS_QUERY_KEY } from "./approval-keys";
import { CLIENT_WEDDINGS_QUERY_KEY } from "./use-client-weddings";

/*
 * The vendors AMPM sent a family, as they read and answer them (CP-26, CP-27, D-330, D-333): who each is, their work
 * and the price AMPM shares. Never what a vendor asked, or who to ring.
 */

/** Everything a family reads of one wedding's vendors hangs under this, and this under their weddings. */
export const clientVendorsKey = (projectId: string) =>
  [...CLIENT_WEDDINGS_QUERY_KEY, projectId, "vendors"] as const;

export const clientVendorsPath = (projectId: string) => `/projects/weddings/${projectId}/vendors`;
const pricesPath = (projectId: string) => `/projects/weddings/${projectId}/vendor-proposals`;

/** The vendors they were sent, by the wedding: one read for the list and for a page that looks for its wedding. */
function useVendorsQuery() {
  const api = useApiClient();
  return (projectId: string) => ({
    queryKey: clientVendorsKey(projectId),
    queryFn: ({ signal }: { readonly signal: AbortSignal }): Promise<ClientVendorOptionList> =>
      api.get(clientVendorsPath(projectId), clientVendorOptionList, signal),
  });
}

/**
 * Every vendor the family was sent for a wedding, by what they do.
 *
 *   const vendors = useClientVendors(wedding.id).data?.items;
 */
export function useClientVendors(projectId: string) {
  const queryOf = useVendorsQuery();
  return useQuery<ClientVendorOptionList>({ ...queryOf(projectId), enabled: projectId !== "" });
}

export interface WeddingOfVendor {
  /** Null once every wedding was read and none has it. */
  readonly projectId: string | null | undefined;
  readonly error: Error | null;
  readonly refetch: () => void;
}

/**
 * Which of the family's weddings a vendor was sent for: a message about one names the vendor alone.
 *
 *   const { projectId } = useWeddingOfVendor(optionId, weddings.map(({ id }) => id));
 */
export function useWeddingOfVendor(
  optionId: string,
  projectIds: readonly string[],
): WeddingOfVendor {
  const queryOf = useVendorsQuery();
  return useQueries({
    queries: projectIds.map((projectId) => queryOf(projectId)),
    combine: (results) => {
      const at = results.findIndex(({ data }) => data?.items.some(({ id }) => id === optionId));
      const isAllRead = results.every(({ data }) => data !== undefined);
      return {
        projectId: projectIds[at] ?? (isAllRead ? null : undefined),
        error: results.find(({ isError }) => isError)?.error ?? null,
        refetch: () => results.forEach((result) => void result.refetch()),
      };
    },
  });
}

/** Every version of every price they were shown, each vendor's newest first, with what they were asked about it. */
export function useClientVendorPrices(projectId: string) {
  const api = useApiClient();
  return useQuery<ClientVendorProposalList>({
    queryKey: [...clientVendorsKey(projectId), "prices"],
    queryFn: ({ signal }) => api.get(pricesPath(projectId), clientVendorProposalList, signal),
    enabled: projectId !== "",
  });
}

/** The pictures and film of a vendor's work, each behind a 15-minute link. */
export function useClientVendorWork(projectId: string, optionId: string) {
  const api = useApiClient();
  return useQuery<ClientVendorWork>({
    queryKey: [...clientVendorsKey(projectId), optionId, "work"],
    queryFn: ({ signal }) =>
      api.get(`${clientVendorsPath(projectId)}/${optionId}/work`, clientVendorWork, signal),
  });
}

/**
 * After an answer, a refused one too, since another of the family may have been first: the vendors with their prices,
 * the budget a yes writes to, and the approvals it settles.
 */
function useReadAnswersAgain(): () => void {
  const queryClient = useQueryClient();
  return () => {
    for (const queryKey of [CLIENT_WEDDINGS_QUERY_KEY, CLIENT_APPROVALS_QUERY_KEY]) {
      void queryClient.invalidateQueries({ queryKey });
    }
  };
}

export type VendorAnswerGiven = VendorDecisionInput & { readonly optionId: string };

/**
 * Put a vendor on the shortlist, or say no to them.
 *
 *   const answer = useAnswerVendor(wedding.id);
 *   answer.mutate({ optionId: option.id, decision: "shortlisted" });
 */
export function useAnswerVendor(projectId: string) {
  const api = useApiClient();
  return useMutation<unknown, Error, VendorAnswerGiven>({
    mutationFn: ({ optionId, ...body }) =>
      api.request(`${clientVendorsPath(projectId)}/${optionId}/decision`, {
        method: "POST",
        body,
        schema: clientVendorOption,
      }),
    onSettled: useReadAnswersAgain(),
  });
}

export interface VendorChosen {
  readonly optionId: string;
  /** What they were asked about the vendor's price; null while no price waits for them. */
  readonly approvalId: string | null;
}

/**
 * Choose a vendor. Where its price waits for their yes, that yes is what chooses it (AC-09.2); otherwise the vendor is
 * chosen and AMPM asks about the price after.
 *
 *   choose.mutate({ optionId: option.id, approvalId: price?.approval.id ?? null });
 */
export function useChooseVendor(projectId: string) {
  const api = useApiClient();
  return useMutation<unknown, Error, VendorChosen>({
    mutationFn: ({ optionId, approvalId }) =>
      approvalId === null
        ? api.request(`${clientVendorsPath(projectId)}/${optionId}/decision`, {
            method: "POST",
            body: { decision: "selected" },
            schema: clientVendorOption,
          })
        : api.request(`/approvals/${approvalId}/decision`, {
            method: "POST",
            body: { decision: "approved" },
            schema: clientApproval,
          }),
    onSettled: useReadAnswersAgain(),
  });
}

/** Say that none of the vendors sent for a work suits them, and what is missing: all are turned down, or none is. */
export function useNoVendorSuits(projectId: string) {
  const api = useApiClient();
  return useMutation<ClientVendorOptionList, Error, VendorNoneRequest>({
    mutationFn: (body) =>
      api.request(`${clientVendorsPath(projectId)}/none`, {
        method: "POST",
        body,
        schema: clientVendorOptionList,
      }),
    onSettled: useReadAnswersAgain(),
  });
}

/** Mint a 15-minute link to the file of a price they were shown: once per press, since every link is written down. */
export function useClientVendorPriceFile(projectId: string) {
  const api = useApiClient();
  return useMutation<DocumentLinkView, Error, string>({
    mutationFn: async (proposalId) => {
      const path = `${pricesPath(projectId)}/${proposalId}/file/link`;
      const link = await api.request(path, { method: "POST", schema: documentLinkView });
      return { ...link, url: api.mediaUrl(link.url) ?? link.url };
    },
  });
}
