import { ScrollView, View } from "react-native";

import { useConversations } from "@ampm/api-client";
import { Screen, ScreenHeader } from "@ampm/ui";

import { CHAT_SUBTITLE, CHAT_TITLE } from "./chat.format";
import { ChatList } from "./chat-list";
import { ChatThreadHeader } from "./chat-thread-header";
import { ThreadComposer, ThreadWords } from "./chat-thread-parts";
import { TalkingNote } from "./talking-note";
import { useChatThread } from "./use-chat-thread";

/** The open conversation: who answers, the words, and the field with what a chat is not for under it. */
function OpenThread({ conversationId }: { readonly conversationId: string }) {
  const thread = useChatThread(conversationId);
  return (
    <View className="min-h-0 min-w-0 flex-1 gap-5" testID="chat-thread">
      <ChatThreadHeader thread={thread} />
      <ThreadWords conversationId={conversationId} thread={thread} />
      <ThreadComposer thread={thread} />
      <TalkingNote />
    </View>
  );
}

/**
 * The chat at a desk (AMessages): the conversations at the left, the open one beside them. Only the words move, so that
 * the list and the field stay in sight.
 *
 *   <ChatDesk conversationId={id} />
 */
export function ChatDesk({ conversationId }: { readonly conversationId: string }) {
  const conversations = useConversations({ status: "all" });
  return (
    <Screen
      width="wide"
      scroll={false}
      header={<ScreenHeader size="display" title={CHAT_TITLE} subtitle={CHAT_SUBTITLE} />}
    >
      <View className="min-h-0 flex-1 flex-row gap-12">
        <ScrollView className="w-96 shrink-0 grow-0" testID="chat-side">
          <ChatList conversations={conversations} openId={conversationId} />
        </ScrollView>
        <OpenThread conversationId={conversationId} />
      </View>
    </Screen>
  );
}
