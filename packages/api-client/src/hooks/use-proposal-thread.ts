import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  documentLinkView,
  hotelProposalInternalView,
  proposalCommentPage,
  proposalCommentView,
  type DocumentLinkView,
  type HotelProposalInternalView,
  type ProposalCommentView,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { type CursorListResult, useCursorList } from "./use-cursor-list";
import { STAFF_PROPOSALS_QUERY_KEY } from "./use-staff-proposals";

/** Which side of a proposal is asking: the client through the portal, or AMPM's staff. */
export type ProposalSide = "client" | "staff";

/** A proposal's own path on that side (CP-10, D-228). */
export function proposalPath(proposalId: string, side: ProposalSide): string {
  const base = side === "client" ? "/consultancy" : "/consultancy-admin";
  return `${base}/proposals/${encodeURIComponent(proposalId)}`;
}

/** The query key of a proposal's comment thread on one side, so a new comment can refresh it. */
export function proposalCommentsQueryKey(proposalId: string, side: ProposalSide) {
  return ["proposal-comments", side, proposalId] as const;
}

/**
 * The comment thread on a proposal, oldest first (`GET …/proposals/:id/comments`): every comment is
 * client-visible, each with its author's name and side. Paginated forward with "Load more".
 *
 * @example
 * const thread = useProposalComments(proposal.id, "client");
 */
export function useProposalComments(
  proposalId: string,
  side: ProposalSide,
): CursorListResult<ProposalCommentView> {
  const api = useApiClient();
  return useCursorList<ProposalCommentView>(
    proposalCommentsQueryKey(proposalId, side),
    (cursor, signal) =>
      api.get(
        `${proposalPath(proposalId, side)}/comments${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`,
        proposalCommentPage,
        signal,
      ),
    { enabled: Boolean(proposalId) },
  );
}

/**
 * Add a comment to a proposal's thread (`POST …/proposals/:id/comments`); the thread refreshes after.
 * A decided or superseded version's thread is closed (409).
 *
 * @example
 * const add = useAddProposalComment(proposal.id, "staff");
 * add.mutate("The terrace is included.");
 */
export function useAddProposalComment(proposalId: string, side: ProposalSide) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<ProposalCommentView, Error, string>({
    mutationFn: (body) =>
      api.request(`${proposalPath(proposalId, side)}/comments`, {
        method: "POST",
        body: { body },
        schema: proposalCommentView,
      }),
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: proposalCommentsQueryKey(proposalId, side),
      });
    },
  });
}

/**
 * Mint a 15-minute link to a proposal's document (`POST …/proposals/:id/document/link`). A mutation, not a
 * query: every mint writes a `document_access_links` row, so it runs once per press. The link comes back
 * resolved against the API base, ready to open. The argument is the proposal's id.
 *
 * @example
 * const link = useProposalDocumentLink("client");
 * link.mutate(proposal.id, { onSuccess: ({ url }) => void Linking.openURL(url) });
 */
export function useProposalDocumentLink(side: ProposalSide) {
  const api = useApiClient();
  return useMutation<DocumentLinkView, Error, string>({
    mutationFn: async (proposalId) => {
      const link = await api.request(`${proposalPath(proposalId, side)}/document/link`, {
        method: "POST",
        schema: documentLinkView,
      });
      return { ...link, url: api.mediaUrl(link.url) ?? link.url };
    },
  });
}

/**
 * Attach the proposal document to a draft (`POST /consultancy-admin/proposals/:id/document`, the raw
 * bytes as octet-stream). The server types the file by content (a PDF or an image), scans it, and files a
 * replacement as the next version; a shared version never takes one (409).
 *
 * @example
 * const attach = useAttachProposalDocument(proposal.id);
 * attach.mutate({ file: picked.file });
 */
export function useAttachProposalDocument(proposalId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<HotelProposalInternalView, Error, { readonly file: BodyInit }>({
    mutationFn: ({ file }) =>
      api.upload(`${proposalPath(proposalId, "staff")}/document`, {
        body: file,
        contentType: "application/octet-stream",
        schema: hotelProposalInternalView,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: STAFF_PROPOSALS_QUERY_KEY });
    },
  });
}
