import { useLocalSearchParams } from "expo-router";

import { ChatThreadScreen } from "@/features/chat/chat-thread-screen";

export default function ChatThreadRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ChatThreadScreen key={id} conversationId={id} />;
}
