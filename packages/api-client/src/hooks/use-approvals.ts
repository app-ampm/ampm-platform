import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import {
  approvalEvidence,
  documentLinkView,
  proposalApproval,
  staffApproval,
  staffApprovalList,
  type ApprovalEvidence,
  type ApprovalListInput,
  type ApprovalOnBehalfInput,
  type ApprovalUpdateRequest,
  type DocumentLinkView,
  type StaffApproval,
  type WeddingApprovalStanding,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { APPROVALS_QUERY_KEY, approvalStandingKey } from "./approval-keys";
import { countsAfter, moveInLists } from "./approval-lists";
import { useCursorList, type CursorListOptions } from "./use-cursor-list";
import { proposalCommentsQueryKey } from "./use-proposal-thread";
import { STAFF_ENQUIRIES_QUERY_KEY } from "./use-staff-enquiries";
import { STAFF_PROPOSALS_QUERY_KEY } from "./use-staff-proposals";
import { WEDDINGS_QUERY_KEY } from "./use-weddings";

/*
 * What AMPM asked its families to decide, as the team reads it (TW-43, D-317): who may answer, how far each
 * is, and an answer written down for someone who gave it on a call. What each may read is the server's to
 * say: a Project Manager's own weddings, and nothing at all for a role with no key.
 */

const APPROVALS_PATH = "/approvals-admin/approvals";

/** Which approvals to list; the pages are the list's own. */
export type ApprovalsQuery = Omit<ApprovalListInput, "cursor" | "limit">;

/**
 * The query string of a list of approvals, naming only what was asked for.
 *
 * @example
 * approvalsSearch({ state: "waiting", projectId }); // "?state=waiting&projectId=…"
 */
export function approvalsSearch(query: ApprovalsQuery, cursor?: string): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...query, cursor }))
    if (value) params.set(key, value);
  const search = params.toString();
  return search ? `?${search}` : "";
}

/**
 * Approvals the reader may see: what waits, soonest day first; what is settled, newest first.
 *
 *   const waiting = useApprovals({ state: "waiting", projectId: wedding.id });
 */
export function useApprovals(query: ApprovalsQuery = {}, options: CursorListOptions = {}) {
  const api = useApiClient();
  return useCursorList<StaffApproval>(
    [...APPROVALS_QUERY_KEY, "list", query],
    (cursor, signal) =>
      api.get(`${APPROVALS_PATH}${approvalsSearch(query, cursor)}`, staffApprovalList, signal),
    options,
  );
}

/** One approval, with who may answer it and what each has said. */
export function useApproval(approvalId: string) {
  const api = useApiClient();
  return useQuery<StaffApproval>({
    queryKey: [...APPROVALS_QUERY_KEY, approvalId],
    queryFn: ({ signal }) => api.get(`${APPROVALS_PATH}/${approvalId}`, staffApproval, signal),
  });
}

/**
 * The approval on one hotel proposal, for whoever may read the proposal; null when it needs none, because
 * its enquiry is on no wedding or it has not been shared.
 *
 *   const approval = useProposalApproval(proposal.id).data;
 */
export function useProposalApproval(
  proposalId: string,
  options: { readonly enabled?: boolean } = {},
) {
  const api = useApiClient();
  return useQuery<StaffApproval | null>({
    queryKey: [...APPROVALS_QUERY_KEY, "proposal", proposalId],
    queryFn: async ({ signal }) => {
      const path = `/consultancy-admin/proposals/${proposalId}/approval`;
      return (await api.get(path, proposalApproval, signal)).approval;
    },
    enabled: options.enabled ?? true,
  });
}

/** The approval a write is about, and the record it moves. */
type WrittenApproval = Pick<StaffApproval, "id" | "recordId">;

/** What the write answered, put wherever the team reads this approval, so no page shows it as it was until it is read again. */
function keepAnswered(queryClient: QueryClient, approval: StaffApproval): void {
  queryClient.setQueryData([...APPROVALS_QUERY_KEY, approval.id], approval);
  moveInLists(queryClient, APPROVALS_QUERY_KEY, approval);
  queryClient.setQueryData<WeddingApprovalStanding>(
    approvalStandingKey(approval.wedding.id),
    (standing) =>
      standing && { ...standing, counts: countsAfter(standing.counts, approval.status) },
  );
}

/**
 * One write to an approval. An answer moves the proposal it is about and that proposal's enquiry, or a line of the
 * wedding's budget and its vendor, so all are read again; and after a refusal too, since the family may have answered first.
 */
function useApprovalWrite<Given extends object>(
  { id, recordId }: WrittenApproval,
  method: "PATCH" | "POST",
  path = "",
) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<StaffApproval, Error, Given>({
    mutationFn: (body) =>
      api.request(`${APPROVALS_PATH}/${id}${path}`, {
        method,
        body,
        schema: staffApproval,
      }),
    onSuccess: (approval) => keepAnswered(queryClient, approval),
    onSettled: () => {
      for (const queryKey of [
        APPROVALS_QUERY_KEY,
        STAFF_ENQUIRIES_QUERY_KEY,
        STAFF_PROPOSALS_QUERY_KEY,
        proposalCommentsQueryKey(recordId, "staff"),
        WEDDINGS_QUERY_KEY,
      ]) {
        void queryClient.invalidateQueries({ queryKey });
      }
    },
  });
}

/**
 * Move the day the family is asked to answer by; they are reminded again before the new one.
 *
 *   const move = useUpdateApproval(approval);
 *   move.mutate({ answerBy: "2027-01-20" });
 */
export function useUpdateApproval(approval: WrittenApproval) {
  return useApprovalWrite<ApprovalUpdateRequest>(approval, "PATCH");
}

/**
 * Write down an answer one of the family gave outside the app: whose it is, and a note of how it came or
 * the message itself (AC-06.6).
 *
 *   const record = useRecordApprovalAnswer(approval);
 *   record.mutate({ approverUserId, decision: "approved", comment: "She called at noon" });
 */
export function useRecordApprovalAnswer(approval: WrittenApproval) {
  return useApprovalWrite<ApprovalOnBehalfInput>(approval, "POST", "/decision");
}

/**
 * Keep the family's message with an approval that is still waiting, then name it in the answer it proves.
 * The server types the file by content and scans it; the family is never shown it.
 *
 *   const keep = useAddApprovalEvidence(approval.id);
 *   keep.mutate({ file: picked.file }, { onSuccess: ({ documentId }) => setEvidence(documentId) });
 */
export function useAddApprovalEvidence(approvalId: string) {
  const api = useApiClient();
  return useMutation<ApprovalEvidence, Error, { readonly file: BodyInit }>({
    mutationFn: ({ file }) =>
      api.upload(`${APPROVALS_PATH}/${approvalId}/evidence`, {
        body: file,
        contentType: "application/octet-stream",
        schema: approvalEvidence,
      }),
  });
}

/**
 * Mint a 15-minute link to a message kept with an approval. A mutation, not a query: every link is written
 * down, so it runs once per press.
 *
 *   const link = useApprovalEvidenceLink(approval.id);
 *   link.mutate(documentId, { onSuccess: ({ url }) => void Linking.openURL(url) });
 */
export function useApprovalEvidenceLink(approvalId: string) {
  const api = useApiClient();
  return useMutation<DocumentLinkView, Error, string>({
    mutationFn: async (documentId) => {
      const path = `${APPROVALS_PATH}/${approvalId}/evidence/${documentId}/link`;
      const link = await api.request(path, { method: "POST", schema: documentLinkView });
      return { ...link, url: api.mediaUrl(link.url) ?? link.url };
    },
  });
}
