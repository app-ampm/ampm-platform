import { useEffect, useState } from "react";
import { useIsFocused } from "expo-router";

import {
  useChatLive,
  useCloseConversation,
  useConversation,
  useMarkChatRead,
  useSendChatMessage,
} from "@ampm/api-client";
import { useToast } from "@ampm/ui";

/**
 * One conversation's state for CP-42's thread: the conversation, the draft, sending (the draft is kept
 * when a send fails), typing both ways, closing, and the read receipt, sent whenever AMPM's unread
 * replies are on screen. Under another page it follows nothing and marks nothing read, so a reply that
 * comes then still counts as waiting.
 */
export function useChatThread(conversationId: string) {
  const toast = useToast();
  const isShowing = useIsFocused();
  const conversation = useConversation(conversationId);
  const live = useChatLive(isShowing ? conversationId : null);
  const send = useSendChatMessage();
  const markRead = useMarkChatRead();
  const close = useCloseConversation();
  const [draft, setDraft] = useState("");

  const unread = conversation.data?.unreadCount ?? 0;
  const { mutate: mark, isPending: marking } = markRead;
  useEffect(() => {
    if (isShowing && unread > 0 && !marking) mark(conversationId);
  }, [isShowing, unread, marking, mark, conversationId]);

  const changeDraft = (text: string): void => {
    setDraft(text);
    if (text.trim().length > 0) live.sendTyping();
  };
  const sendDraft = (body: string): void => {
    send.mutate(
      { id: conversationId, body },
      {
        onSuccess: () => setDraft(""),
        onError: () =>
          toast.show({ title: "Your message was not sent. Try again.", tone: "danger" }),
      },
    );
  };
  return {
    conversation,
    typing: live.typing,
    draft,
    changeDraft,
    sendDraft,
    isSending: send.isPending,
    close,
  };
}

export type ChatThread = ReturnType<typeof useChatThread>;
