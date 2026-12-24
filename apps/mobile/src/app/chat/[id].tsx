import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { parseConsoleView } from "@/features/chat-console/console.format";

const ChatConversationScreen = teamScreen("ChatConversationScreen");

export default function ChatConversationRoute() {
  const { id, view } = useLocalSearchParams<{ id: string; view?: string }>();
  return <ChatConversationScreen conversationId={id} view={parseConsoleView(view)} />;
}
