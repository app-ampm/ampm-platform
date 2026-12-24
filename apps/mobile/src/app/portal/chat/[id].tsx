import { useLocalSearchParams } from "expo-router";

import { clientScreen } from "@/areas/client";

const ChatThreadScreen = clientScreen("ChatThreadScreen");

export default function ChatThreadRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ChatThreadScreen key={id} conversationId={id} />;
}
