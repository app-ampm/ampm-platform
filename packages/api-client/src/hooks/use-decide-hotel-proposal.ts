import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  hotelProposalClientView,
  type HotelProposalClientView,
  type HotelProposalDecisionRequest,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { CLIENT_APPROVALS_QUERY_KEY } from "./approval-keys";
import { HOTEL_ENQUIRIES_QUERY_KEY, hotelEnquiryQueryKey } from "./use-hotel-enquiries";
import { hotelProposalQueryKey, hotelProposalsQueryKey } from "./use-hotel-proposals";
import { proposalCommentsQueryKey } from "./use-proposal-thread";

/**
 * Record the client's decision on a shared proposal (`POST /consultancy/proposals/:id/decision`, CP-10):
 * accept, decline, or request a revision, saying what should change. `enquiryId` is the proposal's enquiry, so success refreshes the
 * proposal, the enquiry's proposal list, and the enquiry itself — the decision moves its status and appends
 * a timeline event the detail header and list both read; what should change joins the comments.
 */
export function useDecideHotelProposal(proposalId: string, enquiryId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<HotelProposalClientView, Error, HotelProposalDecisionRequest>({
    mutationFn: (body) =>
      api.request(`/consultancy/proposals/${proposalId}/decision`, {
        method: "POST",
        body,
        schema: hotelProposalClientView,
      }),
    onSuccess: () => {
      // On a wedding the answer went through the proposal's approval (D-317).
      void queryClient.invalidateQueries({ queryKey: CLIENT_APPROVALS_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: hotelProposalQueryKey(proposalId) });
      void queryClient.invalidateQueries({ queryKey: hotelProposalsQueryKey(enquiryId) });
      void queryClient.invalidateQueries({ queryKey: hotelEnquiryQueryKey(enquiryId) });
      void queryClient.invalidateQueries({ queryKey: HOTEL_ENQUIRIES_QUERY_KEY });
      void queryClient.invalidateQueries({
        queryKey: proposalCommentsQueryKey(proposalId, "client"),
      });
    },
  });
}
