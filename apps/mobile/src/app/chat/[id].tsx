import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { parseConsoleView, parseWords } from "@/features/chat-console/console-address";
import { isFromInbox } from "@/navigation/from-inbox";

const ChatConversationScreen = teamScreen("ChatConversationScreen");

export default function ChatConversationRoute() {
  const { id, view, q, from } = useLocalSearchParams<{
    id: string;
    view?: string;
    q?: string;
    from?: string;
  }>();
  return (
    <ChatConversationScreen
      conversationId={id}
      view={parseConsoleView(view)}
      words={parseWords(q)}
      isFromInbox={isFromInbox(from)}
    />
  );
}
