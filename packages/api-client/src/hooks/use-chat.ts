import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  chatAssigneeList,
  chatMessagePage,
  chatMessageView,
  chatReadResult,
  chatUnreadCount,
  conversationPage,
  conversationView,
  type ChatAssigneeList,
  type ChatMessageView,
  type ChatUnreadCount,
  type ChatReadResult,
  type ConversationAssign,
  type ConversationCreate,
  type ConversationListQuery,
  type ConversationView,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { useCursorList, type CursorListOptions } from "./use-cursor-list";

import { CHAT_QUERY_KEY } from "./chat-keys";

export { CHAT_QUERY_KEY } from "./chat-keys";
// The real-time side (D-221): the shared socket's live updates and typing.
export * from "./use-chat-live";
// The staff console (D-223): its settings and the client panel.
export * from "./use-chat-console";
const BASE = "/chat/conversations";

/** The list's filters as a query string (the defaults left out). */
export function conversationsPath(query: Partial<ConversationListQuery>): string {
  const params = new URLSearchParams();
  if (query.status) params.set("status", query.status);
  if (query.assignee) params.set("assignee", query.assignee);
  if (query.cursor) params.set("cursor", query.cursor);
  if (query.limit) params.set("limit", String(query.limit));
  const text = params.toString();
  return text ? `${BASE}?${text}` : BASE;
}

/** One conversation's path, and what is under it ("/messages", "/read"). */
export function conversationPath(id: string, rest = ""): string {
  return `${BASE}/${encodeURIComponent(id)}${rest}`;
}

/**
 * The conversations the signed-in principal reaches (Q20, D-220): a client their own account's (CP-42),
 * staff those their role handles (TW-98), latest message first, with the reader's unread counts.
 *
 *   const conversations = useConversations({ status: "active" });
 */
export function useConversations(
  query: Partial<Omit<ConversationListQuery, "cursor">> = {},
  options: CursorListOptions = {},
) {
  const api = useApiClient();
  return useCursorList<ConversationView>(
    [...CHAT_QUERY_KEY, "list", query],
    (cursor, signal) => api.get(conversationsPath({ ...query, cursor }), conversationPage, signal),
    options,
  );
}

/**
 * How much the reader has not read across their conversations (CP-42's badges); refreshed by every
 * chat write and live event, which invalidate the chat key.
 *
 *   const unread = useChatUnread({ enabled: isClient }).data?.conversations ?? 0;
 */
export function useChatUnread(
  options: {
    readonly enabled?: boolean | undefined;
    /** For a reader without the live socket (the staff menu's count), how often to ask again. */
    readonly refetchInterval?: number | undefined;
  } = {},
) {
  const api = useApiClient();
  return useQuery<ChatUnreadCount>({
    queryKey: [...CHAT_QUERY_KEY, "unread"],
    queryFn: ({ signal }) => api.get(`${BASE}/unread`, chatUnreadCount, signal),
    enabled: options.enabled ?? true,
    ...(options.refetchInterval ? { refetchInterval: options.refetchInterval } : {}),
  });
}

/** One conversation, for the thread's header. */
export function useConversation(id: string | null) {
  const api = useApiClient();
  return useQuery<ConversationView>({
    queryKey: [...CHAT_QUERY_KEY, "conversation", id],
    queryFn: ({ signal }) => api.get(conversationPath(id ?? ""), conversationView, signal),
    enabled: id !== null,
  });
}

/** A conversation's messages, newest first, a page at a time (the thread shows them oldest at the top). */
export function useChatMessages(id: string | null) {
  const api = useApiClient();
  return useCursorList<ChatMessageView>(
    [...CHAT_QUERY_KEY, "messages", id],
    (cursor, signal) =>
      api.get(
        conversationPath(id ?? "", cursor ? `/messages?cursor=${cursor}` : "/messages"),
        chatMessagePage,
        signal,
      ),
    { enabled: id !== null },
  );
}

/** After any chat write: the lists, the thread and its messages refresh. */
function useChatWritten() {
  const queryClient = useQueryClient();
  return () => void queryClient.invalidateQueries({ queryKey: CHAT_QUERY_KEY });
}

/** Open a conversation with its first message (a client for their own account; staff name the account). */
export function useOpenConversation() {
  const api = useApiClient();
  const written = useChatWritten();
  return useMutation<ConversationView, Error, ConversationCreate>({
    mutationFn: (body) => api.request(BASE, { method: "POST", body, schema: conversationView }),
    onSuccess: written,
  });
}

/** Send a message; a closed conversation reopens. */
export function useSendChatMessage() {
  const api = useApiClient();
  const written = useChatWritten();
  return useMutation<ChatMessageView, Error, { id: string; body: string }>({
    mutationFn: ({ id, body }) =>
      api.request(conversationPath(id, "/messages"), {
        method: "POST",
        body: { body },
        schema: chatMessageView,
      }),
    onSuccess: written,
  });
}

/** The read receipt: marks the other side's messages read, so the unread counts clear. */
export function useMarkChatRead() {
  const api = useApiClient();
  const written = useChatWritten();
  return useMutation<ChatReadResult, Error, string>({
    mutationFn: (id) =>
      api.request(conversationPath(id, "/read"), {
        method: "POST",
        body: {},
        schema: chatReadResult,
      }),
    onSuccess: written,
  });
}

/** Close a conversation (either side). */
export function useCloseConversation() {
  const api = useApiClient();
  const written = useChatWritten();
  return useMutation<ConversationView, Error, string>({
    mutationFn: (id) =>
      api.request(conversationPath(id, "/close"), {
        method: "POST",
        body: {},
        schema: conversationView,
      }),
    onSuccess: written,
  });
}

/** Hand a conversation to a member of staff, or clear it (staff only). */
export function useAssignConversation() {
  const api = useApiClient();
  const written = useChatWritten();
  return useMutation<ConversationView, Error, { id: string } & ConversationAssign>({
    mutationFn: ({ id, assignedUserId }) =>
      api.request(conversationPath(id, "/assignment"), {
        method: "PATCH",
        body: { assignedUserId },
        schema: conversationView,
      }),
    onSuccess: written,
  });
}

/** The staff a conversation can be handed to (staff only). */
export function useChatAssignees(id: string | null) {
  const api = useApiClient();
  return useQuery<ChatAssigneeList>({
    queryKey: [...CHAT_QUERY_KEY, "assignees", id],
    queryFn: ({ signal }) =>
      api.get(conversationPath(id ?? "", "/assignees"), chatAssigneeList, signal),
    enabled: id !== null,
  });
}
