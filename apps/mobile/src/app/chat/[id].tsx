import { useLocalSearchParams } from "expo-router";

import { ChatConversationScreen } from "@/features/chat-console/chat-conversation-screen";
import { parseConsoleView } from "@/features/chat-console/console.format";

export default function ChatConversationRoute() {
  const { id, view } = useLocalSearchParams<{ id: string; view?: string }>();
  return <ChatConversationScreen conversationId={id} view={parseConsoleView(view)} />;
}
