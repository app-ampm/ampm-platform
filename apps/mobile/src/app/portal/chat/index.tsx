import { clientScreen } from "@/areas/client";
import { AppTabBar } from "@/navigation/app-tab-bar";

const ChatListScreen = clientScreen("ChatListScreen");

export default function ChatRoute() {
  return <ChatListScreen tabBar={<AppTabBar />} />;
}
