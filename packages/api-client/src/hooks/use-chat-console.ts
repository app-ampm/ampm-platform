import { useQuery } from "@tanstack/react-query";
import {
  chatConsoleView,
  conversationContextView,
  type ChatConsoleView,
  type ConversationContextView,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { CHAT_QUERY_KEY } from "./chat-keys";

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
