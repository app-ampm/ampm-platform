import { Screen, useLayoutAt } from "@ampm/ui";

import { useBackTo } from "@/navigation/use-back-to";

import { ChatDesk } from "./chat-desk";
import { ChatThreadHeader } from "./chat-thread-header";
import { ThreadComposer, ThreadWords } from "./chat-thread-parts";
import { useChatThread } from "./use-chat-thread";

export interface ChatThreadScreenProps {
  readonly conversationId: string;
}

/** On a phone the conversation has the page: who answers at the top, the words, and the field at the foot. */
function ThreadPage({ conversationId }: ChatThreadScreenProps) {
  const thread = useChatThread(conversationId);
  const back = useBackTo("/portal/chat");
  return (
    <Screen
      width="content"
      scroll={false}
      header={<ChatThreadHeader thread={thread} onBack={back} />}
      footer={thread.conversation.isError ? undefined : <ThreadComposer thread={thread} />}
      testID="chat-thread"
    >
      <ThreadWords conversationId={conversationId} thread={thread} />
    </Screen>
  );
}

/**
 * CP-42's thread (AMessages): the messages oldest first by day, AMPM's typing, and the field at the foot; at a desk
 * beside the other conversations. AMPM's replies are marked read as they show; new ones, typing and read receipts arrive
 * through the chat socket. At `/portal/chat/[id]`.
 */
export function ChatThreadScreen({ conversationId }: ChatThreadScreenProps) {
  const isDesk = useLayoutAt("lg");
  return isDesk ? (
    <ChatDesk conversationId={conversationId} />
  ) : (
    <ThreadPage conversationId={conversationId} />
  );
}
