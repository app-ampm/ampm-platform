import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  CHAT_SOCKET_EVENTS,
  chatConversationNotice,
  chatTypingNotice,
  type ChatTypingNotice,
} from "@ampm/core";
import type { Socket } from "socket.io-client";

import { acquireChatSocket, releaseChatSocket } from "../chat-socket";
import { useApiConnection } from "../provider";
import { CHAT_QUERY_KEY } from "./chat-keys";

/** How long "typing…" shows after the last notice (the API sends one at most every two seconds). */
export const TYPING_SHOWN_MS = 4_000;

/** Refetch every chat query: what changed is read again through REST and its checks. */
function useChatRefresh(): () => void {
  const queryClient = useQueryClient();
  return useCallback(
    () => void queryClient.invalidateQueries({ queryKey: CHAT_QUERY_KEY }),
    [queryClient],
  );
}

/**
 * Keeps the conversation lists current while mounted (CP-42's home and inbox, TW-98's queue): when a
 * conversation the reader reaches changes, the chat queries refetch. The socket is the app's shared one.
 *
 *   useChatInboxLive();
 *   const conversations = useConversations();
 */
export function useChatInboxLive(): void {
  const connection = useApiConnection();
  const refresh = useChatRefresh();
  useEffect(() => {
    const socket = acquireChatSocket(connection);
    const changed = (payload: unknown) => {
      if (chatConversationNotice.safeParse(payload).success) refresh();
    };
    socket.on(CHAT_SOCKET_EVENTS.conversation, changed);
    return () => {
      socket.off(CHAT_SOCKET_EVENTS.conversation, changed);
      releaseChatSocket(connection);
    };
  }, [connection, refresh]);
}

/** What an open conversation shows live: who on the other side is typing, and how to say we are. */
export interface ChatLive {
  readonly typing: ChatTypingNotice | null;
  readonly sendTyping: () => void;
}

/**
 * Follows one conversation while mounted: new messages and read receipts refetch the thread, the
 * other side's typing shows for a moment, and `sendTyping` tells them we are (the API drops repeats).
 * It joins again after every reconnect; null follows nothing.
 *
 *   const { typing, sendTyping } = useChatLive(conversationId);
 */
export function useChatLive(conversationId: string | null): ChatLive {
  const connection = useApiConnection();
  const refresh = useChatRefresh();
  const socketRef = useRef<Socket | null>(null);
  const [typing, setTyping] = useState<ChatTypingNotice | null>(null);

  useEffect(() => {
    if (!conversationId) return;
    const socket = acquireChatSocket(connection);
    socketRef.current = socket;
    const stop = follow(socket, conversationId, refresh, setTyping);
    return () => {
      stop();
      socketRef.current = null;
      releaseChatSocket(connection);
      setTyping(null);
    };
  }, [connection, conversationId, refresh]);

  const sendTyping = useCallback(() => {
    if (conversationId) socketRef.current?.emit(CHAT_SOCKET_EVENTS.typing, { conversationId });
  }, [conversationId]);
  return { typing, sendTyping };
}

/** Joins the conversation (again on each reconnect) and listens for it; returns how to stop. */
function follow(
  socket: Socket,
  conversationId: string,
  refresh: () => void,
  setTyping: (notice: ChatTypingNotice | null) => void,
): () => void {
  let clear: ReturnType<typeof setTimeout> | null = null;
  const join = () => socket.emit(CHAT_SOCKET_EVENTS.join, { conversationId });
  const ours = (payload: unknown) =>
    typeof payload === "object" &&
    payload !== null &&
    "conversationId" in payload &&
    payload.conversationId === conversationId;
  const changed = (payload: unknown) => {
    if (ours(payload)) refresh();
  };
  const typed = (payload: unknown) => {
    const notice = chatTypingNotice.safeParse(payload);
    if (!notice.success || notice.data.conversationId !== conversationId) return;
    setTyping(notice.data);
    if (clear) clearTimeout(clear);
    clear = setTimeout(() => setTyping(null), TYPING_SHOWN_MS);
  };
  if (socket.connected) join();
  socket.on("connect", join);
  socket.on(CHAT_SOCKET_EVENTS.message, changed);
  socket.on(CHAT_SOCKET_EVENTS.read, changed);
  socket.on(CHAT_SOCKET_EVENTS.typing, typed);
  return () => {
    if (clear) clearTimeout(clear);
    socket.off("connect", join);
    socket.off(CHAT_SOCKET_EVENTS.message, changed);
    socket.off(CHAT_SOCKET_EVENTS.read, changed);
    socket.off(CHAT_SOCKET_EVENTS.typing, typed);
    if (socket.connected) socket.emit(CHAT_SOCKET_EVENTS.leave, { conversationId });
  };
}
