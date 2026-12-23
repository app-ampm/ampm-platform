import { useMutation, useQueryClient } from "@tanstack/react-query";
import { proposalCommentPage, proposalCommentView, type ProposalCommentView } from "@ampm/core";

import { useApiClient } from "../provider";
import { clientVendorsKey, clientVendorsPath } from "./use-client-vendors";
import { useCursorList, type CursorListResult } from "./use-cursor-list";
import type { ProposalSide } from "./use-proposal-thread";
import { weddingVendorsKey, weddingVendorsPath } from "./use-vendor-options";

/** One vendor of a wedding, and who is asking: its family, or AMPM's team. */
export interface VendorConversationAt {
  readonly projectId: string;
  readonly optionId: string;
  readonly side: ProposalSide;
}

const keyOf = ({ projectId, optionId, side }: VendorConversationAt) => [
  ...(side === "client" ? clientVendorsKey(projectId) : weddingVendorsKey(projectId)),
  optionId,
  "comments",
];
const pathOf = ({ projectId, optionId, side }: VendorConversationAt): string =>
  `${side === "client" ? clientVendorsPath(projectId) : weddingVendorsPath(projectId)}/${optionId}/comments`;

/**
 * What the family and AMPM say to each other about one vendor, the oldest first (CP-27, D-333). There is one for each
 * vendor, whatever its price has been.
 *
 *   const said = useVendorConversation({ projectId, optionId, side: "client" });
 */
export function useVendorConversation(
  at: VendorConversationAt,
): CursorListResult<ProposalCommentView> {
  const api = useApiClient();
  return useCursorList<ProposalCommentView>(keyOf(at), (cursor, signal) => {
    const page = cursor ? `?cursor=${encodeURIComponent(cursor)}` : "";
    return api.get(`${pathOf(at)}${page}`, proposalCommentPage, signal);
  });
}

/** Write in it. The team's list says who waits for a reply, so it is read again too. */
export function useWriteAboutVendor(at: VendorConversationAt) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<ProposalCommentView, Error, string>({
    mutationFn: (body) =>
      api.request(pathOf(at), { method: "POST", body: { body }, schema: proposalCommentView }),
    onSettled: () => {
      const queryKey = at.side === "client" ? keyOf(at) : weddingVendorsKey(at.projectId);
      void queryClient.invalidateQueries({ queryKey });
    },
  });
}
