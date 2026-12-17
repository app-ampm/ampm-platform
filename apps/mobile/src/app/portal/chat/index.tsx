import { ChatListScreen } from "@/features/chat/chat-list-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function ChatRoute() {
  return <ChatListScreen tabBar={<AppTabBar />} />;
}
