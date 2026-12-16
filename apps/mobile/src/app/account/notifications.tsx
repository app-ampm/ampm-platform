import { NotificationsScreen } from "@/features/notifications/notifications-screen";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function NotificationsRoute() {
  return <NotificationsScreen tabBar={<AppTabBar />} />;
}
