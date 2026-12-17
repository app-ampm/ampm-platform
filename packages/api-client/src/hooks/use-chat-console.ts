import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  chatConsoleView,
  conversationContextView,
  conversationEnquiryResponse,
  type ChatConsoleView,
  type ConversationContextView,
  type ConversationEnquiryRequest,
  type ConversationEnquiryResponse,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { CHAT_QUERY_KEY } from "./chat-keys";
import { STAFF_ENQUIRIES_QUERY_KEY } from "./use-staff-enquiries";

/**
 * The staff chat console's settings (TW-98, D-223): the canned replies and the minutes after which an
 * unassigned conversation is highlighted. Configuration, so it changes rarely: kept for five minutes.
 *
 *   const replies = useChatConsole().data?.cannedReplies ?? [];
 */
export function useChatConsole(options: { readonly enabled?: boolean | undefined } = {}) {
  const api = useApiClient();
  return useQuery<ChatConsoleView>({
    queryKey: ["chat-console"],
    queryFn: ({ signal }) => api.get("/chat/console", chatConsoleView, signal),
    staleTime: 5 * 60_000,
    enabled: options.enabled ?? true,
  });
}

/**
 * The client panel beside a conversation (staff only): the account, its latest subscription and
 * enquiries, and the hotel the conversation is about. Refreshed with the chat queries.
 *
 *   const panel = useConversationContext(conversationId);
 */
export function useConversationContext(id: string | null) {
  const api = useApiClient();
  return useQuery<ConversationContextView>({
    queryKey: [...CHAT_QUERY_KEY, "context", id],
    queryFn: ({ signal }) =>
      api.get(
        `/chat/conversations/${encodeURIComponent(id ?? "")}/context`,
        conversationContextView,
        signal,
      ),
    enabled: id !== null,
  });
}

/**
 * Turn into a request (TW-98, W4 slice 4e, D-225): staff raise a hotel-assistance enquiry from a
 * client's message. The chat and the staff enquiry lists refetch, so the link and the new enquiry show.
 *
 *   raise.mutate({ id, messageId, enquiry: { hotelId, dateFrom, dateTo, guestEstimate: 200 } });
 */
export function useRaiseChatEnquiry() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<
    ConversationEnquiryResponse,
    Error,
    { readonly id: string } & ConversationEnquiryRequest
  >({
    mutationFn: ({ id, ...body }) =>
      api.request(`/chat/conversations/${encodeURIComponent(id)}/enquiry`, {
        method: "POST",
        body,
        schema: conversationEnquiryResponse,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CHAT_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: STAFF_ENQUIRIES_QUERY_KEY });
    },
  });
}
