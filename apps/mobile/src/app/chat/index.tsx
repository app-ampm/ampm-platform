import { useLocalSearchParams } from "expo-router";

import { ChatConsoleScreen } from "@/features/chat-console/chat-console-screen";
import { parseConsoleView } from "@/features/chat-console/console.format";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function ChatConsoleRoute() {
  const { view } = useLocalSearchParams<{ view?: string }>();
  return <ChatConsoleScreen view={parseConsoleView(view)} tabBar={<AppTabBar />} />;
}
