import { useLocalSearchParams } from "expo-router";

import { teamScreen } from "@/areas/team";
import { parseConsoleView, parseWords } from "@/features/chat-console/console.format";
import { AppTabBar } from "@/navigation/app-tab-bar";

const ChatConsoleScreen = teamScreen("ChatConsoleScreen");

export default function ChatConsoleRoute() {
  const { view, q } = useLocalSearchParams<{ view?: string; q?: string }>();
  return (
    <ChatConsoleScreen view={parseConsoleView(view)} words={parseWords(q)} tabBar={<AppTabBar />} />
  );
}
