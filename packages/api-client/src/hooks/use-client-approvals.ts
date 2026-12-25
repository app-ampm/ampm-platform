import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  approvalCounts,
  clientApproval,
  clientApprovalList,
  type ApprovalCounts,
  type ApprovalDecisionInput,
  type ClientApproval,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { CLIENT_APPROVALS_QUERY_KEY } from "./approval-keys";
import { countsAfter, moveInLists } from "./approval-lists";
import { approvalsSearch, type ApprovalsQuery } from "./approvals-search";
import { CLIENT_WEDDINGS_QUERY_KEY } from "./use-client-weddings";
import { useCursorList, type CursorListOptions } from "./use-cursor-list";
import { HOTEL_ENQUIRIES_QUERY_KEY } from "./use-hotel-enquiries";
import { hotelProposalQueryKey } from "./use-hotel-proposals";
import { proposalCommentsQueryKey } from "./use-proposal-thread";

/*
 * What AMPM asked the family to decide, as they read it themselves (CP-35, D-317). Everyone on the wedding
 * reads them; `canDecide` says whether this reader may answer now. Who at AMPM wrote an answer down, and the
 * message kept with it, never come this far.
 */

const CLIENT_COUNTS_KEY = [...CLIENT_APPROVALS_QUERY_KEY, "counts"] as const;

/**
 * The family's approvals: what waits for them, soonest day first; what is settled, newest first.
 *
 *   const waiting = useClientApprovals({ state: "waiting" });
 */
export function useClientApprovals(query: ApprovalsQuery = {}, options: CursorListOptions = {}) {
  const api = useApiClient();
  return useCursorList<ClientApproval>(
    [...CLIENT_APPROVALS_QUERY_KEY, "list", query],
    (cursor, signal) =>
      api.get(`/approvals${approvalsSearch(query, cursor)}`, clientApprovalList, signal),
    options,
  );
}

/** How many approvals wait for the family, and how many they have decided. */
export function useClientApprovalCounts(options: { readonly enabled?: boolean } = {}) {
  const api = useApiClient();
  return useQuery<ApprovalCounts>({
    queryKey: CLIENT_COUNTS_KEY,
    queryFn: ({ signal }) => api.get("/approvals/counts", approvalCounts, signal),
    enabled: options.enabled ?? true,
  });
}

/** One approval of the family's wedding. */
export function useClientApproval(approvalId: string) {
  const api = useApiClient();
  return useQuery<ClientApproval>({
    queryKey: [...CLIENT_APPROVALS_QUERY_KEY, approvalId],
    queryFn: ({ signal }) => api.get(`/approvals/${approvalId}`, clientApproval, signal),
  });
}

/**
 * Answer an approval: yes, a request for changes saying which, or no saying why. The answer may settle what
 * it is about: a proposal, with its enquiry and its comments, or a line of the wedding's budget. Those are read
 * again; and after a refusal too, since another of the family may have answered first.
 *
 *   const decide = useDecideApproval(approval);
 *   decide.mutate({ decision: "revision_requested", comment: "Ten rooms fewer, please" });
 */
export function useDecideApproval({ id, recordId }: Pick<ClientApproval, "id" | "recordId">) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<ClientApproval, Error, ApprovalDecisionInput>({
    mutationFn: (body) =>
      api.request(`/approvals/${id}/decision`, { method: "POST", body, schema: clientApproval }),
    onSuccess: (approval) => {
      queryClient.setQueryData([...CLIENT_APPROVALS_QUERY_KEY, id], approval);
      queryClient.setQueryData<ApprovalCounts>(
        CLIENT_COUNTS_KEY,
        (counts) => counts && countsAfter(counts, approval.status),
      );
      moveInLists(queryClient, CLIENT_APPROVALS_QUERY_KEY, approval);
    },
    onSettled: () => {
      for (const queryKey of [
        CLIENT_APPROVALS_QUERY_KEY,
        HOTEL_ENQUIRIES_QUERY_KEY,
        CLIENT_WEDDINGS_QUERY_KEY,
        hotelProposalQueryKey(recordId),
        proposalCommentsQueryKey(recordId, "client"),
      ]) {
        void queryClient.invalidateQueries({ queryKey });
      }
    },
  });
}
