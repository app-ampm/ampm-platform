import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { parseConsoleView } from "@/features/chat-console/console.format";
import { isFromInbox } from "@/navigation/from-inbox";

const ChatConversationScreen = teamScreen("ChatConversationScreen");

export default function ChatConversationRoute() {
  const { id, view, from } = useLocalSearchParams<{ id: string; view?: string; from?: string }>();
  return (
    <ChatConversationScreen
      conversationId={id}
      view={parseConsoleView(view)}
      isFromInbox={isFromInbox(from)}
    />
  );
}
