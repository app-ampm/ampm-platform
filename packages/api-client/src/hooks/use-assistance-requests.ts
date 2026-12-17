import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  assistanceRequestResponse,
  assistanceServiceList,
  type AssistanceRequestInput,
  type AssistanceRequestResponse,
  type AssistanceServiceList,
} from "@ampm/core";
import { z } from "zod";

import { useApiClient } from "../provider";
import { HOTEL_ENQUIRIES_QUERY_KEY } from "./use-hotel-enquiries";

export const ASSISTANCE_SERVICES_QUERY_KEY = ["consultancy", "assistance-services"] as const;

const discarded = z.object({ id: z.string() });

/**
 * The hotel-assistance services CP-07 step 3 offers (`GET /consultancy/assistance-services`), each said
 * to be included in the plan or chargeable (never a fee). Reference data: kept fresh for the session.
 */
export function useAssistanceServices() {
  const api = useApiClient();
  return useQuery<AssistanceServiceList>({
    queryKey: ASSISTANCE_SERVICES_QUERY_KEY,
    queryFn: () =>
      api.request("/consultancy/assistance-services", { schema: assistanceServiceList }),
    staleTime: Infinity,
  });
}

/**
 * Send (or save as drafts) one request for one or more hotels (`POST /consultancy/assistance-requests`):
 * one enquiry per hotel, a hotel's open enquiry returned as it stands, a demo prospect routed to Sales.
 * Refreshes the enquiries list.
 *
 * @example const send = useSendAssistanceRequest(); send.mutate({ hotelIds, services, details });
 */
export function useSendAssistanceRequest() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<AssistanceRequestResponse, Error, AssistanceRequestInput>({
    mutationFn: (body) =>
      api.request("/consultancy/assistance-requests", {
        method: "POST",
        body,
        schema: assistanceRequestResponse,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: HOTEL_ENQUIRIES_QUERY_KEY });
    },
  });
}

/** Discard the client's own unsent draft (`DELETE /consultancy/enquiries/:id/draft`). */
export function useDiscardEnquiryDraft() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<unknown, Error, string>({
    mutationFn: (enquiryId) =>
      api.request(`/consultancy/enquiries/${enquiryId}/draft`, {
        method: "DELETE",
        schema: discarded,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: HOTEL_ENQUIRIES_QUERY_KEY });
    },
  });
}
