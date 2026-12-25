import { NotificationsScreen } from "@/areas/shared";
import { AppTabBar } from "@/navigation/app-tab-bar";

export default function NotificationsRoute() {
  return <NotificationsScreen tabBar={<AppTabBar />} />;
}
