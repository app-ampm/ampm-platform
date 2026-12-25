import { useStaffAccess } from "@ampm/api-client";
import type { ConversationView } from "@ampm/core";

/** The reply grant of live chat (permission-matrix §5.9 row 259); read-only roles have none. */
const REPLY_KEY = "creative.live_chat_conversations_messages.create";

/**
 * Whether the reader may answer a chat, by what it is about: Hotel and Guest Relations on their own topics only, and a
 * role that only reads chats none. The server decides.
 *
 *   const mayReply = useMayReply();
 *   mayReply(conversation.topic);
 */
export function useMayReply(): (topic: ConversationView["topic"]) => boolean {
  const access = useStaffAccess();
  return (topic) =>
    access.holds(REPLY_KEY) ||
    (topic !== "general" && access.holdsFor(REPLY_KEY, { subjects: [topic] }));
}
